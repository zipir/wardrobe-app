import CoreLocation
import ExpoModulesCore
import MapKit
import WeatherKit

// Şehir arama ve hava durumu, tamamen Apple servisleriyle:
// - Şehir arama MapKit ile yapılır; konum izni gerekmez, ücretsizdir.
// - Hava durumu WeatherKit ile alınır; anahtar gerekmez, uygulamanın WeatherKit yetkisi
//   (entitlement) yeterlidir. Ayda 500 bin sorguya kadar ücretsizdir.
// Kullanıcının gerçek konumu hiç okunmaz; yalnızca seçtiği şehrin merkezi kullanılır.

struct CityResult: Record {
  @Field var name: String = ""
  @Field var region: String? = nil
  @Field var country: String? = nil
  @Field var countryCode: String? = nil
  @Field var latitude: Double = 0
  @Field var longitude: Double = 0
}

struct DayForecast: Record {
  /// Günün başlangıcı, ISO 8601 (şehrin saat diliminde gün başı).
  @Field var date: String = ""
  @Field var highC: Double = 0
  @Field var lowC: Double = 0
  /// Yağış olasılığı, 0–1.
  @Field var precipitationChance: Double = 0
  /// none, rain, snow, sleet, hail, mixed
  @Field var precipitation: String = "none"
  /// WeatherKit durum kodu (clear, cloudy, rain, heavySnow …).
  @Field var condition: String = ""
  /// SF Symbol adı (sun.max, cloud.rain …).
  @Field var symbolName: String = ""
  @Field var windKph: Double = 0
}

struct CurrentWeather: Record {
  @Field var temperatureC: Double = 0
  @Field var apparentTemperatureC: Double = 0
  @Field var condition: String = ""
  @Field var symbolName: String = ""
  @Field var humidity: Double = 0
  @Field var windKph: Double = 0
  @Field var isDaylight: Bool = true
}

/// Apple, WeatherKit verisi gösterilen her ekranda Apple Weather logosu ve yasal
/// bilgilendirme bağlantısı istiyor.
struct WeatherAttribution: Record {
  @Field var serviceName: String = ""
  @Field var logoLightUrl: String = ""
  @Field var logoDarkUrl: String = ""
  @Field var legalPageUrl: String = ""
}

struct WeatherResult: Record {
  @Field var current: CurrentWeather = CurrentWeather()
  @Field var days: [DayForecast] = []
  @Field var attribution: WeatherAttribution = WeatherAttribution()
}

final class CitySearchFailedException: GenericException<String>, @unchecked Sendable {
  override var reason: String { "Şehir araması yapılamadı: \(param)" }
}

final class WeatherUnavailableException: GenericException<String>, @unchecked Sendable {
  override var reason: String { "Hava durumu alınamadı: \(param)" }
}

public class WeatherModule: Module {
  public func definition() -> ModuleDefinition {
    Name("Weather")

    // İşlevler self'e bağlı değil (static); eşzamanlı çağrılarda paylaşılan durum yok.
    AsyncFunction("searchCitiesAsync") { (query: String) async throws -> [CityResult] in
      try await WeatherModule.searchCities(query: query)
    }

    AsyncFunction("forecastAsync") { (latitude: Double, longitude: Double) async throws -> WeatherResult in
      try await WeatherModule.forecast(latitude: latitude, longitude: longitude)
    }
  }

  // MARK: - Şehir arama

  // MapKit arama nesneleri ana iş parçacığında oluşturulur.
  @MainActor
  private static func searchCities(query: String) async throws -> [CityResult] {
    let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
    guard trimmed.count >= 2 else { return [] }

    let request = MKLocalSearch.Request()
    request.naturalLanguageQuery = trimmed
    request.resultTypes = .address
    if #available(iOS 18.0, *) {
      // Yalnızca şehir/ilçe düzeyindeki sonuçlar; sokak adresleri gelmez.
      request.addressFilter = MKAddressFilter(including: [.locality])
    }

    let response: MKLocalSearch.Response
    do {
      response = try await MKLocalSearch(request: request).start()
    } catch let error as MKError where error.code == .placemarkNotFound {
      return []
    } catch {
      throw CitySearchFailedException(error.localizedDescription)
    }

    var seen = Set<String>()
    var results: [CityResult] = []
    for item in response.mapItems {
      let placemark = item.placemark
      guard let name = placemark.locality ?? placemark.administrativeArea ?? item.name else { continue }
      let key = "\(name)|\(placemark.administrativeArea ?? "")|\(placemark.isoCountryCode ?? "")"
      guard seen.insert(key).inserted else { continue }

      var city = CityResult()
      city.name = name
      city.region = placemark.administrativeArea
      city.country = placemark.country
      city.countryCode = placemark.isoCountryCode
      city.latitude = placemark.coordinate.latitude
      city.longitude = placemark.coordinate.longitude
      results.append(city)
      if results.count == 10 { break }
    }
    return results
  }

  // MARK: - Hava durumu

  private static func forecast(latitude: Double, longitude: Double) async throws -> WeatherResult {
    let service = WeatherService.shared
    let location = CLLocation(latitude: latitude, longitude: longitude)

    let weather: (WeatherKit.CurrentWeather, Forecast<DayWeather>)
    let attribution: WeatherKit.WeatherAttribution
    do {
      weather = try await service.weather(for: location, including: .current, .daily)
      attribution = try await service.attribution
    } catch {
      throw WeatherUnavailableException(error.localizedDescription)
    }
    let (current, daily) = weather

    var result = WeatherResult()

    var now = CurrentWeather()
    now.temperatureC = current.temperature.converted(to: .celsius).value
    now.apparentTemperatureC = current.apparentTemperature.converted(to: .celsius).value
    now.condition = current.condition.rawValue
    now.symbolName = current.symbolName
    now.humidity = current.humidity
    now.windKph = current.wind.speed.converted(to: .kilometersPerHour).value
    now.isDaylight = current.isDaylight
    result.current = now

    let formatter = ISO8601DateFormatter()
    // Bugün ve yarın yeterli: "bugün ne giysem" ve akşamdan "yarın ne giysem".
    result.days = daily.forecast.prefix(2).map { day in
      var forecast = DayForecast()
      forecast.date = formatter.string(from: day.date)
      forecast.highC = day.highTemperature.converted(to: .celsius).value
      forecast.lowC = day.lowTemperature.converted(to: .celsius).value
      forecast.precipitationChance = day.precipitationChance
      forecast.precipitation = day.precipitation.rawValue
      forecast.condition = day.condition.rawValue
      forecast.symbolName = day.symbolName
      forecast.windKph = day.wind.speed.converted(to: .kilometersPerHour).value
      return forecast
    }

    var mark = WeatherAttribution()
    mark.serviceName = attribution.serviceName
    mark.logoLightUrl = attribution.combinedMarkLightURL.absoluteString
    mark.logoDarkUrl = attribution.combinedMarkDarkURL.absoluteString
    mark.legalPageUrl = attribution.legalPageURL.absoluteString
    result.attribution = mark

    return result
  }
}
