import React, { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './store/AuthContext'
import { AdminProvider } from './store/AdminContext'
import { AppProvider } from './store/AppContext'
import Layout from './components/Layout'
import Navbar from './components/Navbar'
import Home from './pages/Home'
import Library from './pages/Library'
import Read from './pages/Read'
import Bookmarks from './pages/Bookmarks'
import Discuss from './pages/Discuss'
import DiscussDetail from './pages/DiscussDetail'
import Search from './pages/Search'
import AuthPage from './pages/AuthPage'
import Annotations from './pages/Annotations'

const AdminPage = lazy(() => import('./pages/Admin'))

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AdminProvider>
          <AppProvider>
            <Layout>
              <Navbar />
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/library" element={<Library />} />
                <Route path="/read/:id" element={<Read />} />
                <Route path="/bookmarks" element={<Bookmarks />} />
                <Route path="/discuss" element={<Discuss />} />
                <Route path="/discuss/:id" element={<DiscussDetail />} />
                <Route path="/search" element={<Search />} />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/annotations" element={<Annotations />} />
                <Route path="/admin" element={<Suspense fallback={null}><AdminPage /></Suspense>} />
              </Routes>
            </Layout>
          </AppProvider>
        </AdminProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
