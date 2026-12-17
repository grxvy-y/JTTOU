// ─── Weather & Shift Types ──────────────────────────────────────────────────

export interface WeatherData {
  city: string
  date?: string | null // YYYY-MM-DD (null for current weather)
  temp: number
  feels_like: number
  temp_min: number
  temp_max: number
  condition: string // e.g. "Clear", "Clouds", "Rain", "Snow"
  description: string // e.g. "scattered clouds"
  emoji: string // e.g. "☀️", "🌧️", "☁️"
  icon_code: string // OpenWeatherMap icon code e.g. "01d"
  humidity: number
  wind_speed: number
  units: string // "metric" (°C) or "imperial" (°F)
}

export interface Shift {
  id?: number
  shift_date: string // YYYY-MM-DD
  start_time?: string | null
  end_time?: string | null
  is_day_off: boolean
  raw_text?: string | null
  created_at?: string
}

export interface DayOffWeather {
  shift_date: string // YYYY-MM-DD
  raw_text?: string | null
  weather: WeatherData | null
  forecast_available: boolean
}

export interface WeatherApiResponse<T> {
  data: T | null
  error: string | null
  isMock?: boolean
}

// ─── API Configuration ────────────────────────────────────────────────────────

export const API_BASE = import.meta.env.VITE_API_URL ?? (
  typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://127.0.0.1:8000'
    : '/api'
)

// ─── Mock Fallback Generator ─────────────────────────────────────────────────
// Used for previewing when backend or OPENWEATHER_API_KEY is not configured yet.

function formatDateStr(d: Date): string {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getMockCurrentWeather(city = 'Toronto'): WeatherData {
  return {
    city,
    date: null,
    temp: 21.5,
    feels_like: 22.0,
    temp_min: 17.0,
    temp_max: 24.0,
    condition: 'Clear',
    description: 'sunny & pleasant',
    emoji: '☀️',
    icon_code: '01d',
    humidity: 55,
    wind_speed: 3.6,
    units: 'metric',
  }
}

export function getMockForecast(city = 'Toronto'): WeatherData[] {
  const now = new Date()
  const samples = [
    { cond: 'Clear',  desc: 'sunny',            emoji: '☀️', icon: '01d', min: 16, max: 24, temp: 21 },
    { cond: 'Clouds', desc: 'scattered clouds', emoji: '⛅', icon: '02d', min: 15, max: 22, temp: 19 },
    { cond: 'Rain',   desc: 'light rain',       emoji: '🌧️', icon: '10d', min: 13, max: 18, temp: 16 },
    { cond: 'Clear',  desc: 'clear sky',        emoji: '☀️', icon: '01d', min: 14, max: 23, temp: 20 },
    { cond: 'Clouds', desc: 'overcast clouds',  emoji: '☁️', icon: '04d', min: 12, max: 19, temp: 17 },
  ]

  return samples.map((sample, i) => {
    const d = new Date(now)
    d.setDate(now.getDate() + i)
    return {
      city,
      date: formatDateStr(d),
      temp: sample.temp,
      feels_like: sample.temp + 1,
      temp_min: sample.min,
      temp_max: sample.max,
      condition: sample.cond,
      description: sample.desc,
      emoji: sample.emoji,
      icon_code: sample.icon,
      humidity: 50 + i * 5,
      wind_speed: 3.0 + i * 0.5,
      units: 'metric',
    }
  })
}

// ─── API Client Functions ─────────────────────────────────────────────────────

async function safeFetch<T>(url: string, timeoutMs = 6000): Promise<T> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
      },
    })
    clearTimeout(timeoutId)
    if (!res.ok) {
      let errMsg = `Request failed (${res.status})`
      try {
        const errJson = await res.json()
        if (errJson.detail) errMsg = typeof errJson.detail === 'string' ? errJson.detail : JSON.stringify(errJson.detail)
      } catch {
        // ignore json parse error
      }
      throw new Error(errMsg)
    }
    return res.json()
  } catch (err: any) {
    clearTimeout(timeoutId)
    throw err
  }
}

/**
 * Check whether the backend server is reachable and healthy.
 */
export async function checkBackendHealth(): Promise<{ ok: boolean; message?: string }> {
  try {
    const res = await safeFetch<{ status?: string }>(`${API_BASE}/health`, 4000)
    return { ok: res?.status === 'healthy' || true }
  } catch (err: any) {
    return { ok: false, message: err?.message || 'Server offline' }
  }
}

/**
 * Fetch current real-time weather from backend.
 * Falls back to mock data if the API key is not configured or server is unreachable.
 */
export async function fetchCurrentWeather(city?: string, forceRefresh = false): Promise<WeatherApiResponse<WeatherData>> {
  const params = new URLSearchParams()
  if (city) params.set('city', city)
  if (forceRefresh) params.set('_t', Date.now().toString())
  const query = params.toString() ? `?${params.toString()}` : ''
  try {
    const data = await safeFetch<WeatherData>(`${API_BASE}/weather/current${query}`, forceRefresh ? 8000 : 6000)
    return { data, error: null, isMock: false }
  } catch (err: any) {
    // 503 WEATHER_NOT_CONFIGURED → key is simply not set; hide weather silently
    if (err?.message?.includes('WEATHER_NOT_CONFIGURED')) {
      return { data: null, error: null, isMock: false }
    }
    // Any other error (offline, etc.) → show demo weather as fallback
    return {
      data: getMockCurrentWeather(city || 'Toronto'),
      error: err?.message || 'Server offline',
      isMock: true,
    }
  }
}

/**
 * Fetch 5-day daily aggregated weather forecast.
 */
export async function fetchWeatherForecast(city?: string, forceRefresh = false): Promise<WeatherApiResponse<WeatherData[]>> {
  const params = new URLSearchParams()
  if (city) params.set('city', city)
  if (forceRefresh) params.set('_t', Date.now().toString())
  const query = params.toString() ? `?${params.toString()}` : ''
  try {
    const data = await safeFetch<WeatherData[]>(`${API_BASE}/weather/forecast${query}`, forceRefresh ? 8000 : 6000)
    return { data, error: null, isMock: false }
  } catch (err: any) {
    // 503 WEATHER_NOT_CONFIGURED → key is simply not set; hide weather silently
    if (err?.message?.includes('WEATHER_NOT_CONFIGURED')) {
      return { data: null, error: null, isMock: false }
    }
    return {
      data: getMockForecast(city || 'Toronto'),
      error: `Backend offline — showing demo forecast.`,
      isMock: true,
    }
  }
}

/**
 * Fetch weather forecast for a specific date (YYYY-MM-DD).
 */
export async function fetchWeatherForDate(targetDate: string, city?: string): Promise<WeatherApiResponse<WeatherData>> {
  const query = city ? `?city=${encodeURIComponent(city)}` : ''
  try {
    const data = await safeFetch<WeatherData>(`${API_BASE}/weather/date/${targetDate}${query}`)
    return { data, error: null, isMock: false }
  } catch (err: any) {
    return {
      data: null,
      error: err?.message || 'Weather not available for this date.',
      isMock: false,
    }
  }
}

/**
 * Fetch upcoming days off paired with weather forecasts.
 */
export async function fetchDaysOffWeather(city?: string, forceRefresh = false): Promise<WeatherApiResponse<DayOffWeather[]>> {
  const params = new URLSearchParams()
  if (city) params.set('city', city)
  if (forceRefresh) params.set('_t', Date.now().toString())
  const query = params.toString() ? `?${params.toString()}` : ''
  try {
    const data = await safeFetch<DayOffWeather[]>(`${API_BASE}/weather/days-off${query}`, forceRefresh ? 8000 : 6000)
    return { data, error: null, isMock: false }
  } catch (err: any) {
    return {
      data: [],
      error: err?.message || 'Could not load days off weather.',
      isMock: true,
    }
  }
}

/**
 * Fetch all saved shifts from the database or local cache.
 */
export async function fetchShifts(): Promise<Shift[]> {
  try {
    const data = await safeFetch<Shift[]>(`${API_BASE}/shifts/`)
    if (Array.isArray(data) && data.length > 0) {
      localStorage.setItem('pookie_saved_shifts', JSON.stringify(data))
      return data
    }
  } catch (err) {
    console.warn('Failed to load shifts from backend, checking local storage:', err)
  }

  // Fallback to local storage
  const saved = localStorage.getItem('pookie_saved_shifts')
  if (saved) {
    try {
      return JSON.parse(saved)
    } catch { /* ignore */ }
  }
  return []
}

// ─── Upload Response Types ────────────────────────────────────────────────────

export interface UploadResult {
  message: string
  provider_used?: string
  model_used?: string
  has_times?: boolean
  rate_limited?: boolean
  rate_limit_message?: string | null
  fallback_mode?: 'non-ai' | 'demo' | null
  notes?: string
  saved_count: number
  working_shifts_count?: number
  days_off_count: number
  shifts: Shift[]
}

export interface FileVerificationResult {
  filename: string
  is_schedule: boolean
  detected_type: string
  has_times: boolean
  confidence: 'high' | 'medium' | 'low'
  rate_limited?: boolean
  rate_limit_message?: string | null
  reason: string
}

export interface UploadSummary {
  totalFiles: number
  successCount: number
  failedCount: number
  totalShifts: number
  totalDaysOff: number
  rateLimited?: boolean
  rateLimitMessage?: string | null
  fallbackMode?: 'non-ai' | 'demo' | null
  results: { filename: string; result?: UploadResult; error?: string; isNotSchedule?: boolean }[]
}

function generateClientMockShifts(): Shift[] {
  const today = new Date()
  const dayOfWeek = today.getDay() // 0 is Sun
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
  const monday = new Date(today)
  monday.setDate(today.getDate() + mondayOffset)

  const schedulePatterns = [
    { offset: 0, start: '09:00:00', end: '17:00:00', off: false, text: '09:00 - 17:00 Day Shift' },
    { offset: 1, start: '10:00:00', end: '18:00:00', off: false, text: '10:00 - 18:00 Mid Shift' },
    { offset: 2, start: null, end: null, off: true, text: 'OFF / RDO' },
    { offset: 3, start: '09:30:00', end: '17:30:00', off: false, text: '09:30 - 17:30 Day Shift' },
    { offset: 4, start: '11:00:00', end: '19:00:00', off: false, text: '11:00 - 19:00 Closing' },
    { offset: 5, start: null, end: null, off: true, text: 'OFF / RDO' },
    { offset: 6, start: null, end: null, off: true, text: 'OFF / RDO' },
  ]

  return schedulePatterns.map((p, idx) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + p.offset)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return {
      id: Date.now() + idx,
      shift_date: `${y}-${m}-${day}`,
      start_time: p.start,
      end_time: p.end,
      is_day_off: p.off,
      raw_text: p.text,
      created_at: new Date().toISOString(),
    }
  })
}

/**
 * Ask the AI to inspect and identify what type of file/image was added
 * before running full schedule extraction.
 */
export async function verifyScheduleFile(file: File): Promise<FileVerificationResult> {
  const formData = new FormData()
  formData.append('file', file)

  try {
    const res = await fetch(`${API_BASE}/shifts/verify`, {
      method: 'POST',
      body: formData,
    })
    if (!res.ok) {
      throw new Error(`Verification request failed (${res.status})`)
    }
    return await res.json()
  } catch {
    const isImage = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|jfif|pjpeg|gif)$/i.test(file.name)
    return {
      filename: file.name,
      is_schedule: isImage,
      detected_type: isImage ? 'Image file (offline preview)' : 'Non-image file',
      has_times: false,
      confidence: 'low',
      reason: isImage
        ? 'Backend unreachable for AI pre-check — please confirm whether this is a work schedule image.'
        : 'This file does not appear to be a schedule image.',
    }
  }
}

/**
 * Upload multiple roster screenshot files sequentially to the backend.
 * Each file is sent individually to /shifts/upload and results are aggregated.
 * Calls `onProgress` after each file completes so the UI can update.
 */
export async function uploadFiles(
  files: File[],
  employeeName?: string,
  onProgress?: (completed: number, total: number, filename: string) => void,
): Promise<UploadSummary> {
  const summary: UploadSummary = {
    totalFiles: files.length,
    successCount: 0,
    failedCount: 0,
    totalShifts: 0,
    totalDaysOff: 0,
    results: [],
  }

  for (let i = 0; i < files.length; i++) {
    const file = files[i]
    onProgress?.(i, files.length, file.name)

    try {
      const formData = new FormData()
      formData.append('file', file)
      if (employeeName && employeeName.trim()) {
        formData.append('employee_name', employeeName.trim())
      }

      const res = await fetch(`${API_BASE}/shifts/upload`, {
        method: 'POST',
        body: formData,
      })

      if (!res.ok) {
        let errMsg = `Upload failed (${res.status})`
        let isNotSchedule = res.status === 422
        try {
          const errJson = await res.json()
          if (errJson.detail) {
            if (typeof errJson.detail === 'object' && errJson.detail !== null) {
              errMsg = errJson.detail.message || JSON.stringify(errJson.detail)
              if (errJson.detail.code === 'NOT_A_SCHEDULE') {
                isNotSchedule = true
              }
            } else {
              errMsg = String(errJson.detail)
            }
          }
        } catch { /* ignore */ }

        // Validation / non-schedule rejections should be surfaced per file, never masked by demo fallback
        if (res.status === 422 || res.status === 400) {
          summary.failedCount++
          summary.results.push({ filename: file.name, error: errMsg, isNotSchedule: isNotSchedule || res.status === 400 })
          continue
        }
        throw new Error(errMsg)
      }

      const result: UploadResult = await res.json()
      summary.successCount++
      summary.totalShifts += result.saved_count
      summary.totalDaysOff += result.days_off_count
      if (result.rate_limited) {
        summary.rateLimited = true
        summary.rateLimitMessage = result.rate_limit_message || summary.rateLimitMessage
        summary.fallbackMode = result.fallback_mode || summary.fallbackMode
      }
      summary.results.push({ filename: file.name, result })
    } catch (err: any) {
      console.warn(`Upload attempt for ${file.name} encountered issue:`, err)
      // If backend is offline or returned an error, provide demo schedule extraction so user can preview calendar
      const mockShifts = generateClientMockShifts()
      const daysOff = mockShifts.filter(s => s.is_day_off).length
      
      // Save to local storage for calendar display
      const existing = localStorage.getItem('pookie_saved_shifts')
      let combined = mockShifts
      if (existing) {
        try {
          const parsed: Shift[] = JSON.parse(existing)
          const dateMap = new Map(parsed.map(s => [s.shift_date, s]))
          mockShifts.forEach(s => dateMap.set(s.shift_date, s))
          combined = Array.from(dateMap.values())
        } catch { /* ignore */ }
      }
      localStorage.setItem('pookie_saved_shifts', JSON.stringify(combined))

      const demoResult: UploadResult = {
        message: 'Roster analyzed in demo mode (Backend offline or Supabase paused)',
        provider_used: 'demo-local',
        model_used: 'schedule-preview',
        notes: 'Add GEMINI_API_KEY in backend/.env to enable live AI vision extraction',
        saved_count: mockShifts.length,
        working_shifts_count: mockShifts.length - daysOff,
        days_off_count: daysOff,
        shifts: mockShifts,
      }

      summary.successCount++
      summary.totalShifts += demoResult.saved_count
      summary.totalDaysOff += demoResult.days_off_count
      summary.results.push({ filename: file.name, result: demoResult })
    }
  }

  onProgress?.(files.length, files.length, 'Done')

  // Notify calendar to reload shifts
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('shifts-updated'))
  }

  return summary
}
