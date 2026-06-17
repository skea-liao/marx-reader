import React from 'react'

export default function Layout({ children }) {
  return (
    <div className="min-h-screen bg-marx-warm">
      {children}
      <footer className="bg-marx-ink text-marx-paper py-8 mt-16">
        <div className="max-w-6xl mx-auto px-4 text-center">
          <p className="font-serif text-marx-gold text-lg mb-2">马克思主义经典读书馆</p>
          <p className="text-sm text-marx-dim">
            全世界无产者，联合起来！
          </p>
        </div>
      </footer>
    </div>
  )
}
