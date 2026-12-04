/**
 * The catalog the public pages read from.
 *
 * Both functions return a promise and can fail, exactly like a real HTTP
 * call, so the pages already handle loading, empty and error states. When
 * the matching backend route lands, replace the body of a function with
 *
 *     return api.get('/athletes')
 *
 * and nothing else in the app has to change.
 */

import { DEVICES } from '../data/devices'
import type { Athlete, Device } from './types'

export async function fetchAthletes(): Promise<Athlete[]> {
  // No verified athlete profiles are published yet.
  return []
}

export async function fetchDevices(): Promise<Device[]> {
  return DEVICES
}
