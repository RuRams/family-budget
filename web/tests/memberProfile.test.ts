import assert from 'node:assert/strict'
import test from 'node:test'
import { memberProfileChanges } from '../src/household/memberProfile.ts'

test('does not repeatedly sync an avatar when the server omits the field', () => {
  assert.deepEqual(memberProfileChanges({ display_name: 'Member' }, 'Member', 'avatar.png'), {})
  assert.deepEqual(memberProfileChanges({ display_name: 'Old' }, 'Member', 'avatar.png'), { display_name: 'Member' })
})

test('syncs supported avatar and name changes', () => {
  assert.deepEqual(memberProfileChanges({ display_name: 'Old', avatar_filename: '' }, 'Member', 'avatar.png'), {
    display_name: 'Member',
    avatar_filename: 'avatar.png',
  })
  assert.deepEqual(memberProfileChanges({ display_name: 'Member', avatar_filename: 'avatar.png' }, 'Member', 'avatar.png'), {})
})
