import React, { Suspense, lazy, Component } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './store/AuthContext'
import { AdminProvider } from './store/AdminContext'
import { AppProvider } from './store/AppContext'
import Layout from './components/Layout'
import Navbar from './components/Navbar'
import Home from './pages/Home'

const Library = lazy(() => import('./pages/Library'))
const Read = lazy(() => import('./pages/Read'))
const Bookmarks = lazy(() => import('./pages/Bookmarks'))
const Discuss = lazy(() => import('./pages/Discuss'))
const DiscussDetail = lazy(() => import('./pages/DiscussDetail'))
const Search = lazy(() => import('./pages/Search'))
const AuthPage = lazy(() => import('./pages/AuthPage'))
const Annotations = lazy(() => import('./pages/Annotations'))
const Concepts = lazy(() => import('./pages/Concepts'))
const Stats = lazy(() => import('./pages/Stats'))
const Notes = lazy(() => import('./pages/Notes'))
const AdminPage = lazy(() => import('./pages/Admin'))
const Trash = lazy(() => import('./pages/Trash'))
const Tags = lazy(() => import('./pages/Tags'))

function PageFallback() {
  return (
    <div className="flex items-center justify-center py-24">
      <div className="w-8 h-8 border-2 border-marx-red border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }
  static getDerivedStateFromError(error) {
    return { error }
  }
  componentDidCatch(error, info) {
    console.error('Page Error:', error, info)
  }
  render() {
    if (this.state.error) {
      return (
        <div className="flex flex-col items-center justify-center py-24 px-4 text-center">
          <p className="font-serif text-lg text-marx-red mb-2">页面加载出错</p>
          <p className="font-sans text-sm text-marx-ink/50 mb-4">{this.state.error.message}</p>
          <button onClick={() => { this.setState({ error: null }); window.location.reload() }}
            className="px-4 py-2 bg-marx-red text-white font-serif rounded-lg cursor-pointer border-none">
            重新加载
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AdminProvider>
          <AppProvider>
            <Layout>
              <Navbar />
              <ErrorBoundary>
                <Suspense fallback={<PageFallback />}>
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
                  <Route path="/concepts" element={<Concepts />} />
                  <Route path="/stats" element={<Stats />} />
                  <Route path="/notes" element={<Notes />} />
                  <Route path="/admin" element={<AdminPage />} />
                  <Route path="/trash" element={<Trash />} />
                  <Route path="/tags" element={<Tags />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
            </Layout>
          </AppProvider>
        </AdminProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
