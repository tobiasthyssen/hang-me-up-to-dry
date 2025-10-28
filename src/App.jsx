import React, { useState, useEffect } from 'react';
import { Cloud, CloudRain, Wind, Droplets, Sun, AlertCircle, MapPin } from 'lucide-react';

function App() {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [location, setLocation] = useState(null);
  const [cityInput, setCityInput] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);

  const getWeatherByCity = async (cityName) => {
    setLoading(true);
    setError(null);
    
    try {
      // Geocode city name
      const geoResponse = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`
      );

      if (!geoResponse.ok) throw new Error('Failed to find city');

      const geoData = await geoResponse.json();
      
      if (!geoData.results || geoData.results.length === 0) {
        throw new Error('City not found. Try another name.');
      }

      const { latitude, longitude, name, country } = geoData.results[0];
      setLocation({ latitude, longitude, name, country });

      // Fetch weather data
      const weatherResponse = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m&timezone=auto`
      );

      if (!weatherResponse.ok) throw new Error('Failed to fetch weather data');

      const weatherData = await weatherResponse.json();
      setWeather(weatherData);
      setShowManualInput(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const getWeatherByLocation = async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Get user's location
      const position = await new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
          reject(new Error('Geolocation is not supported by your browser'));
          return;
        }
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          timeout: 10000,
          enableHighAccuracy: false
        });
      });

      const { latitude, longitude } = position.coords;
      setLocation({ latitude, longitude });

      // Fetch weather data
      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m&timezone=auto`
      );

      if (!response.ok) throw new Error('Failed to fetch weather data');

      const data = await response.json();
      setWeather(data);
    } catch (err) {
      if (err.message.includes('denied') || err.code === 1) {
        setError('Location access denied. Please use manual city entry below.');
        setShowManualInput(true);
      } else if (err.message.includes('timeout') || err.code === 3) {
        setError('Location request timed out. Please use manual city entry below.');
        setShowManualInput(true);
      } else if (err.message.includes('not supported')) {
        setError('Geolocation not supported. Please use manual city entry below.');
        setShowManualInput(true);
      } else {
        setError(err.message);
        setShowManualInput(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCitySubmit = (e) => {
    e.preventDefault();
    if (cityInput.trim()) {
      getWeatherByCity(cityInput.trim());
    }
  };

  const evaluateDryingConditions = () => {
    if (!weather) return null;

    const temp = weather.current.temperature_2m;
    const humidity = weather.current.relative_humidity_2m;
    const windSpeed = weather.current.wind_speed_10m;
    const precipitation = weather.current.precipitation || 0;
    const rain = weather.current.rain || 0;

    let score = 0;
    let reasons = [];

    // Temperature check
    if (temp >= 20) {
      score += 3;
      reasons.push('Good temperature for drying');
    } else if (temp >= 15) {
      score += 2;
      reasons.push('Moderate temperature');
    } else if (temp < 10) {
      score -= 1;
      reasons.push('Cold temperature - slower drying');
    }

    // Humidity check
    if (humidity < 50) {
      score += 3;
      reasons.push('Low humidity - excellent for drying');
    } else if (humidity < 70) {
      score += 1;
      reasons.push('Moderate humidity');
    } else {
      score -= 2;
      reasons.push('High humidity - slow drying');
    }

    // Wind check
    if (windSpeed >= 10 && windSpeed <= 25) {
      score += 2;
      reasons.push('Good breeze for drying');
    } else if (windSpeed > 25) {
      score += 1;
      reasons.push('Very windy - secure clothes well');
    } else if (windSpeed < 5) {
      reasons.push('Light wind - slower drying');
    }

    // Precipitation check
    if (precipitation > 0 || rain > 0) {
      score = -10;
      reasons = ['Currently raining - do not dry outside!'];
    }

    return { score, reasons };
  };

  const getRecommendation = (score) => {
    if (score >= 6) {
      return { text: 'Perfect for drying!', color: 'text-green-600', bg: 'bg-green-50', icon: Sun };
    } else if (score >= 3) {
      return { text: 'Good conditions', color: 'text-blue-600', bg: 'bg-blue-50', icon: Wind };
    } else if (score >= 0) {
      return { text: 'Okay, but slow drying', color: 'text-yellow-600', bg: 'bg-yellow-50', icon: Cloud };
    } else {
      return { text: 'Not recommended', color: 'text-red-600', bg: 'bg-red-50', icon: CloudRain };
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Checking weather conditions...</p>
        </div>
      </div>
    );
  }

  if (!weather) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-lg p-8 max-w-md w-full">
          <h1 className="text-2xl font-bold text-gray-800 mb-6 text-center">
            Can I Dry Clothes Outside?
          </h1>
          
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          )}

          <button
            onClick={getWeatherByLocation}
            className="w-full bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition font-medium mb-4 flex items-center justify-center gap-2"
          >
            <MapPin className="w-5 h-5" />
            Use My Location
          </button>

          <div className="relative mb-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-white text-gray-500">or</span>
            </div>
          </div>

          <form onSubmit={handleCitySubmit}>
            <input
              type="text"
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              placeholder="Enter city name (e.g., Aarhus)"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg mb-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              className="w-full bg-gray-800 text-white px-6 py-3 rounded-lg hover:bg-gray-900 transition font-medium"
            >
              Check Weather
            </button>
          </form>
        </div>
      </div>
    );
  }

  const evaluation = evaluateDryingConditions();
  const recommendation = getRecommendation(evaluation.score);
  const Icon = recommendation.icon;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 p-4">
      <div className="max-w-2xl mx-auto pt-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-2 text-center">
          Can I Dry Clothes Outside?
        </h1>
        {location && (
          <p className="text-center text-gray-600 mb-6">
            {location.name ? `${location.name}, ${location.country}` : `${location.latitude.toFixed(2)}, ${location.longitude.toFixed(2)}`}
          </p>
        )}

        <div className={`${recommendation.bg} rounded-lg shadow-lg p-8 mb-6`}>
          <div className="flex items-center justify-center mb-4">
            <Icon className={`w-16 h-16 ${recommendation.color}`} />
          </div>
          <h2 className={`text-3xl font-bold text-center mb-2 ${recommendation.color}`}>
            {recommendation.text}
          </h2>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Current Conditions</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-3">
              <Sun className="w-8 h-8 text-orange-500" />
              <div>
                <p className="text-sm text-gray-600">Temperature</p>
                <p className="text-xl font-bold text-gray-800">{weather.current.temperature_2m}°C</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Droplets className="w-8 h-8 text-blue-500" />
              <div>
                <p className="text-sm text-gray-600">Humidity</p>
                <p className="text-xl font-bold text-gray-800">{weather.current.relative_humidity_2m}%</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Wind className="w-8 h-8 text-gray-500" />
              <div>
                <p className="text-sm text-gray-600">Wind Speed</p>
                <p className="text-xl font-bold text-gray-800">{weather.current.wind_speed_10m} km/h</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <CloudRain className="w-8 h-8 text-blue-700" />
              <div>
                <p className="text-sm text-gray-600">Precipitation</p>
                <p className="text-xl font-bold text-gray-800">{weather.current.precipitation || 0} mm</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-3">Analysis</h3>
          <ul className="space-y-2">
            {evaluation.reasons.map((reason, index) => (
              <li key={index} className="flex items-start gap-2">
                <span className="text-blue-600 mt-1">•</span>
                <span className="text-gray-700">{reason}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex gap-3">
          <button
            onClick={getWeatherByLocation}
            className="flex-1 bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition font-medium"
          >
            Refresh Weather
          </button>
          <button
            onClick={() => {
              setWeather(null);
              setError(null);
              setCityInput('');
            }}
            className="flex-1 bg-gray-200 text-gray-800 py-3 rounded-lg hover:bg-gray-300 transition font-medium"
          >
            Change Location
          </button>
        </div>
      </div>
    </div>
  );
}

export default App;