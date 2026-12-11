const BASE = '/api/v1'
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])
const FALLBACK_MESSAGE = 'Beklenmeyen bir hata oluştu'

/** Oturum yok veya süresi dolmuş (401). */
export class UnauthorizedError extends Error {
  constructor(message = 'Giriş yapmanız gerekiyor') {
    super(message)
    this.name = 'UnauthorizedError'
  }
}

/** Sunucunun ProblemDetail yanıtından gelen, kullanıcıya gösterilebilir hata. */
export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function readCookie(name: string): string | null {
  const match = document.cookie.split('; ').find((c) => c.startsWith(name + '='))
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null
}

async function csrfToken(): Promise<string> {
  let token = readCookie('XSRF-TOKEN')
  if (!token) {
    await fetch(`${BASE}/auth/csrf`, { credentials: 'same-origin' })
    token = readCookie('XSRF-TOKEN')
  }
  return token ?? ''
}

async function problemDetail(res: Response): Promise<string | null> {
  try {
    const body = await res.json()
    return typeof body?.detail === 'string' ? body.detail : null
  } catch {
    return null
  }
}

/** Backend API çağrısı. Yazma isteklerine CSRF başlığı ekler; hataları tipli istisnalara çevirir. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase()
  const headers = new Headers(init.headers)
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (!SAFE_METHODS.has(method)) {
    headers.set('X-XSRF-TOKEN', await csrfToken())
  }

  const res = await fetch(`${BASE}${path}`, { ...init, method, headers, credentials: 'same-origin' })

  if (res.status === 401) {
    throw new UnauthorizedError((await problemDetail(res)) ?? undefined)
  }
  if (!res.ok) {
    throw new ApiError(res.status, (await problemDetail(res)) ?? FALLBACK_MESSAGE)
  }
  if (res.status === 204 || res.headers.get('Content-Length') === '0') {
    return undefined as T
  }
  return (await res.json()) as T
}
