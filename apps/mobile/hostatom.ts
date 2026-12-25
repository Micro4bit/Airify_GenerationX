export const origin = 'https://airify.micro4bit.com'
export type Profile = {
  id: number
  email: string
  nickname: string
  terms: number
  weight_kg?: number|string|null
  phone?: string|null
  entries?: import('./Timeline').TimelineEntry[]
  day?: string
  prefs?: {gps?:boolean; areaAlerts?:boolean; riskAlerts?:boolean; area?:string}
  timeline: number
}
type Request = {
  signup: { email: string; password: string }
  login: { email: string; password: string }
  verify: { email: string; token: string }
  resend: { email: string }
  session: never
  logout: never
  record: { weight_kg:number;day:string; start:number;end:number;rate:number;pm25:number }
  remove: {day:string;uid:string}
  preferences: NonNullable<Profile['prefs']>
  profile: {nickname:string;weight_kg?:number;previous_weight_kg?:number;phone?:string}
  accept: { weight_kg:number;phone?:string;version: 1; confirmed: true; nickname: string }
  allow: { version: 2; confirmed: true }
  withdraw: { version: 1; confirmed: true }
}
export class MemberError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
export async function member<A extends keyof Request>(
  action: A,
  ...args: Request[A] extends never ? [] : [Request[A]]
): Promise<A extends 'signup' | 'resend' | 'logout' ? { ok: true } : Profile> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 18000)
  try {
    // Bytes keep Android's HTTP client from appending charset to the strict JSON media type.
    const res = await fetch(origin + '/api/member/' + action, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        'X-Airify': '1',
      },
      body: new TextEncoder().encode(JSON.stringify(args[0] ?? {})).buffer,
      signal: controller.signal,
    })
    if (!res.ok)
      throw new MemberError(
        res.status,
        res.status === 412 ? "น้ำหนักในบัญชีเปลี่ยนแล้ว กรุณาตรวจสอบอีกครั้ง" : res.status === 429
          ? 'ทำรายการบ่อยเกินไป กรุณารอ 10 นาที'
          : res.status === 409
            ? action==='record'||action==='remove'?'ตรวจสอบวันและช่วงเวลาที่ซ้อนกัน':'มีบัญชีนี้แล้ว กรุณาเข้าสู่ระบบ'
            : res.status === 401
              ? action === 'verify'
                ? 'รหัสไม่ถูกต้องหรือหมดอายุ'
                : action === 'login'
                  ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'
                  : 'กรุณาเข้าสู่ระบบอีกครั้ง'
              : res.status === 400
                ? action === 'verify' || action === 'resend'
                  ? 'กรุณาเริ่มสมัครใหม่'
                  : 'ตรวจสอบอีเมลและรหัสผ่าน'
                : 'ไม่สามารถทำรายการได้ กรุณาลองใหม่',
      )
    const data = await res.json()
    if (['signup', 'resend', 'logout'].includes(action)) {
      if (data?.ok !== true) throw Error()
    } else {
      if (
        !Number.isSafeInteger(Number(data?.id)) ||
        Number(data.id) < 1 ||
        typeof data.email !== 'string' ||
        !data.email.includes('@') ||
        typeof data.nickname !== 'string' ||
        ![0, 1, '0', '1'].includes(data.terms) ||
        ![0, 1, '0', '1'].includes(data.timeline)
      )
        throw Error()
      for (const key of ['id', 'terms', 'timeline'])
        data[key] = Number(data[key])
    }
    return data
  } catch (e) {
    if (e instanceof MemberError) throw e
    throw new MemberError(0, 'เชื่อมต่อ Airify ไม่สำเร็จ กรุณาลองอีกครั้ง')
  } finally {
    clearTimeout(timer)
  }
}
