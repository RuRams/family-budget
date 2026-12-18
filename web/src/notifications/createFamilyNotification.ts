import { pocketbase } from '../lib/pocketbase'

export type FamilyNotificationType = 'expense' | 'income' | 'purchase' | 'other'

export async function createFamilyNotification(input: {
  household: string
  actorId: string
  actorName: string
  eventType: FamilyNotificationType
  title: string
  body: string
  link: string
}) {
  try {
    await pocketbase.collection('notifications').create({
      household: input.household,
      actor: input.actorId,
      actor_name: input.actorName.slice(0, 80),
      event_type: input.eventType,
      title: input.title.slice(0, 160),
      body: input.body.slice(0, 500),
      link: input.link.slice(0, 255),
      read_by: [input.actorId],
    })
  } catch (error) {
    console.warn('Family notification could not be created.', error)
  }
}
