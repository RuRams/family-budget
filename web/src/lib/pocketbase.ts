import PocketBase from 'pocketbase'

const pocketBaseUrl = import.meta.env.VITE_POCKETBASE_URL || 'http://127.0.0.1:8091'

export const pocketbase = new PocketBase(pocketBaseUrl)
pocketbase.autoCancellation(false)
