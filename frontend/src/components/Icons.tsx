import {
  Crown,
  Heart,
  User,
  Briefcase,
  Sparkles,
  Sun,
  Cloud,
  CloudSun,
  CloudRain,
  Snowflake,
  CloudLightning,
} from 'lucide-react'

export function RoleIcon({ role, size = 16, color }: { role?: string; size?: number; color?: string }) {
  if (role === 'admin') return <Crown size={size} strokeWidth={2.1} color={color || '#450717'} />
  if (role === 'pookie') return <Heart size={size} strokeWidth={2.1} color={color || '#e5164c'} fill={color || '#e5164c'} />
  return <User size={size} strokeWidth={2.1} color={color || '#450717'} />
}

export function EventIcon({ type, size = 14, color }: { type?: string; size?: number; color?: string }) {
  if (type === 'day_off') return <Heart size={size} strokeWidth={2.1} color={color || '#b05a7a'} fill={color || '#b05a7a'} />
  if (type === 'personal') return <Sparkles size={size} strokeWidth={2.1} color={color || '#7a9a5a'} />
  return <Briefcase size={size} strokeWidth={2.1} color={color || '#5a7aaa'} />
}

export function WeatherIcon({ condition, size = 16, color }: { condition?: string; size?: number; color?: string }) {
  const c = (condition || '').toLowerCase()
  const iconColor = color || '#450717'
  if (c.includes('clear') || c.includes('sun')) return <Sun size={size} strokeWidth={2.1} color={iconColor} />
  if (c.includes('thunder') || c.includes('storm')) return <CloudLightning size={size} strokeWidth={2.1} color={iconColor} />
  if (c.includes('rain') || c.includes('drizzle')) return <CloudRain size={size} strokeWidth={2.1} color={iconColor} />
  if (c.includes('snow')) return <Snowflake size={size} strokeWidth={2.1} color={iconColor} />
  if (c.includes('overcast')) return <Cloud size={size} strokeWidth={2.1} color={iconColor} />
  if (c.includes('cloud')) return <CloudSun size={size} strokeWidth={2.1} color={iconColor} />
  return <CloudSun size={size} strokeWidth={2.1} color={iconColor} />
}
