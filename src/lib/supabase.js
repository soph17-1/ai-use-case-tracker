import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env?.VITE_SUPABASE_URL?.trim()
const supabaseAnonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY?.trim()

function decodeBase64UrlSegment(segment) {
  if (!segment || !/^[A-Za-z0-9_-]+$/.test(segment) || segment.length % 4 === 1) return null

  try {
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/')
    const paddedBase64 = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
    return atob(paddedBase64)
  } catch {
    return null
  }
}

function decodeJwtPayload(segment) {
  const decoded = decodeBase64UrlSegment(segment)
  if (decoded === null) return null

  try {
    return JSON.parse(decoded)
  } catch {
    return null
  }
}

export function isSupportedSupabaseAnonKey(key) {
  if (typeof key !== 'string') return false

  if (key.startsWith('sb_publishable_')) {
    const suffix = key.slice('sb_publishable_'.length)
    return /^[A-Za-z0-9_-]{20,}$/.test(suffix)
  }

  const parts = key.split('.')
  if (parts.length !== 3 || parts.some((part) => !part)) return false

  const header = decodeJwtPayload(parts[0])
  const payload = decodeJwtPayload(parts[1])
  const signatureIsWellFormed = decodeBase64UrlSegment(parts[2]) !== null

  return Boolean(
    header
      && typeof header.alg === 'string'
      && header.alg !== 'none'
      && payload?.role === 'anon'
      && signatureIsWellFormed,
  )
}

export function getSupabaseConfigurationError(url, key) {
  if (!url || !key) {
    return 'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the local environment.'
  }

  if (!isSupportedSupabaseAnonKey(key)) {
    return 'Supabase is not configured. VITE_SUPABASE_ANON_KEY must be a Supabase anon JWT or publishable key.'
  }

  try {
    const parsedUrl = new URL(url)
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      throw new Error('Unsupported protocol')
    }
  } catch {
    return 'Supabase is not configured. VITE_SUPABASE_URL must be a valid HTTP or HTTPS URL.'
  }

  return null
}

const validationError = getSupabaseConfigurationError(supabaseUrl, supabaseAnonKey)
let client = null
let clientError = null

if (!validationError) {
  try {
    client = createClient(supabaseUrl, supabaseAnonKey)
  } catch {
    clientError = 'Supabase is not configured. Check that VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are valid.'
  }
}

export const supabaseConfigurationError = validationError ?? clientError
export const supabase = client
