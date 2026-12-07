// A student's level comes from their profile (UG unless they chose PG).
// The server enforces the same rule; this only drives the UI.
export const levelOf = (user) => (user?.ugOrPg === 'PG' ? 'PG' : 'UG')
export const isPg = (user) => levelOf(user) === 'PG'
export const examLabel = (user) => (isPg(user) ? 'NEET PG' : 'NEET UG')
