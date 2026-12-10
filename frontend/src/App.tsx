import { Keypad } from './calculator/Keypad'

function App() {
  return (
    <main className="app">
      {/* The design has no visible title; the heading stays for screen-reader navigation. */}
      <h1 className="visually-hidden">Calculator</h1>
      <Keypad />
    </main>
  )
}

export default App
