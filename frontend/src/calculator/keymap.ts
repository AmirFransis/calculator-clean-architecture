import type { Action } from './calculatorReducer'

export interface KeyInput {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  target: EventTarget | null
}

export function actionForKey(_input: KeyInput): Action | null {
  return null
}
