import { useState, useEffect, useMemo } from 'react'
import type { WeatherData, DayOffWeather } from '../services/api'
import {
  fetchCurrentWeather,
  fetchWeatherForecast,
  fetchDaysOffWeather,
  API_BASE,
} from '../services/api'

export function useCalendarWeather(city: string) {
  const [currentWeather, setCurrentWeather] = useState<WeatherData | null>(null)
  const [forecast, setForecast] = useState<WeatherData[]>([])
  const [daysOffWeather, setDaysOffWeather] = useState<DayOffWeather[]>([])
  const [weatherNotice, setWeatherNotice] = useState<string | null>(null)
  const [loadingWeather, setLoadingWeather] = useState(false)
  const [isLiveWeather, setIsLiveWeather] = useState(false)
  const [refreshConfirm, setRefreshConfirm] = useState(false)
  const [refreshStatus, setRefreshStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const loadWeather = async (targetCity: string, isManualRefresh = false) => {
    setLoadingWeather(true)
    if (isManualRefresh) {
      setRefreshStatus(null)
    }
    try {
      const [curRes, foreRes, daysOffRes] = await Promise.all([
        fetchCurrentWeather(targetCity, isManualRefresh),
        fetchWeatherForecast(targetCity, isManualRefresh),
        fetchDaysOffWeather(targetCity, isManualRefresh),
      ])

      if (curRes.data) setCurrentWeather(curRes.data)
      if (foreRes.data) setForecast(foreRes.data)
      if (daysOffRes.data) setDaysOffWeather(daysOffRes.data)

      const live = !curRes.isMock && !!curRes.data
      setIsLiveWeather(live)

      if (isManualRefresh) {
        setRefreshConfirm(false)
        if (live && curRes.data) {
          setWeatherNotice(null)
          setRefreshStatus({
            type: 'success',
            message: `Backend confirmed & synced! Real-time weather for ${curRes.data.city} active. Demo mode stopped.`,
          })
          setTimeout(() => setRefreshStatus(null), 5000)
        } else {
          setRefreshStatus({
            type: 'error',
            message: `Could not reach backend at ${API_BASE} (${curRes.error || 'Connection failed'}). Ensure the backend server is running, then try again.`,
          })
        }
      } else {
        if (curRes.error) setWeatherNotice(`Could not reach backend (${curRes.error}) — showing demo weather.`)
        else setWeatherNotice(null)
      }
    } catch (err: any) {
      console.warn('Weather data loading error:', err)
      setIsLiveWeather(false)
      if (isManualRefresh) {
        setRefreshStatus({
          type: 'error',
          message: `Backend refresh failed: ${err?.message || 'Offline'}. Check if backend is running.`,
        })
      } else {
        setWeatherNotice('Could not load live weather.')
      }
    } finally {
      setLoadingWeather(false)
    }
  }

  useEffect(() => {
    loadWeather(city)
  }, [city])

  const forecastMap = useMemo(() => {
    const map = new Map<string, WeatherData>()
    forecast.forEach(item => { if (item.date) map.set(item.date, item) })
    return map
  }, [forecast])

  return {
    currentWeather,
    forecast,
    forecastMap,
    daysOffWeather,
    weatherNotice,
    loadingWeather,
    isLiveWeather,
    refreshConfirm,
    setRefreshConfirm,
    refreshStatus,
    setRefreshStatus,
    setWeatherNotice,
    loadWeather,
  }
}

export default useCalendarWeather
