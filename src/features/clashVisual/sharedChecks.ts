export interface Schedule {
  enabled: boolean
  interval: number | ''
  timeout: number | ''
}

export const defaults: Schedule = { enabled: false, interval: 60, timeout: 5000 }

export function readSchedule(raw: string): Schedule | undefined {
  try {
    const value = JSON.parse(raw)
    if (typeof value?.enabled === 'boolean' &&
      (value.interval === '' || typeof value.interval === 'number') &&
      (value.timeout === '' || typeof value.timeout === 'number')) {
      return value
    }
  } catch {
    // Invalid settings cannot be used for a preview.
  }
}

export function validInterval(value: Schedule['interval']) {
  return value !== '' && Number.isInteger(value) && value > 0 && value <= 86400
}

export function validTimeout({ interval, timeout }: Schedule) {
  return interval !== '' && timeout !== '' && Number.isInteger(timeout) && timeout > 0 && timeout < interval * 1000
}

export function validSharedChecks(raw?: string): boolean {
  // Servers predating shared checks omit the setting altogether.
  if (raw === undefined) return true
  const schedule = readSchedule(raw)
  return !!schedule && validInterval(schedule.interval) && validTimeout(schedule)
}
