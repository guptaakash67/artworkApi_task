import { /* useState */ } from 'react'
import './App.css'
import ArtworksTable from './ArtworksTable'

function App() {
  // No local state needed in App; the artworks table manages its own state

  return (
    <>
      {/* Render only the Artworks table */}
      <div className="artworks-container">
        <h2>Artworks</h2>
        <ArtworksTable />
      </div>
    </>
  )
}

export default App
