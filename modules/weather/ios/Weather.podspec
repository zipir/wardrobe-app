Pod::Spec.new do |s|
  s.name           = 'Weather'
  s.version        = '1.0.0'
  s.summary        = 'Şehir arama ve hava durumu (Apple MapKit + WeatherKit)'
  s.description    = 'Şehir adını koordinata çevirir ve WeatherKit ile günlük hava tahminini cihazdan alır.'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = {
    :ios => '17.0'
  }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'WeatherKit', 'MapKit', 'CoreLocation'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
