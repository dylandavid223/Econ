import test from 'node:test'
import assert from 'node:assert/strict'

import {
  validateRegisterInput,
  validateLoginInput,
} from '../src/controllers/authController.js'

test('registration requires every field', () => {
  const result = validateRegisterInput({ name: 'Achieng' })
  assert.equal(result.ok, false)
  assert.equal(result.status, 400)
  assert.equal(result.message, 'All fields are required')
})

test('registration rejects an invalid email', () => {
  const result = validateRegisterInput({
    name: 'Achieng',
    email: 'not-an-email',
    password: 'Str0ngPass',
    role: 'athlete',
  })
  assert.equal(result.ok, false)
  assert.match(result.message, /email/i)
})

test('registration rejects a short password', () => {
  const result = validateRegisterInput({
    name: 'Achieng',
    email: 'a@example.com',
    password: 'short',
    role: 'athlete',
  })
  assert.equal(result.ok, false)
  assert.match(result.message, /8 characters/)
})

test('registration rejects an unknown role', () => {
  const result = validateRegisterInput({
    name: 'Achieng',
    email: 'a@example.com',
    password: 'Str0ngPass',
    role: 'admin',
  })
  assert.equal(result.ok, false)
  assert.equal(result.message, 'Invalid role')
})

test('registration normalises the name and email', () => {
  const result = validateRegisterInput({
    name: '  Achieng Odera  ',
    email: '  ACHIENG@Example.COM ',
    password: 'Str0ngPass',
    role: 'athlete',
  })
  assert.equal(result.ok, true)
  assert.equal(result.value.name, 'Achieng Odera')
  assert.equal(result.value.email, 'achieng@example.com')
})

test('login requires both fields', () => {
  assert.equal(validateLoginInput({ email: 'a@example.com' }).ok, false)
  assert.equal(validateLoginInput({ password: 'x' }).ok, false)
})

test('login accepts a valid pair and lowercases the email', () => {
  const result = validateLoginInput({ email: 'A@EXAMPLE.com', password: 'secret' })
  assert.equal(result.ok, true)
  assert.equal(result.value.email, 'a@example.com')
})
