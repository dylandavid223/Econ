import { lazy, Suspense } from 'react'

import { BrowserRouter, Route, Routes } from 'react-router-dom'

import Navbar from './components/Navbar'
import ErrorBoundary from './components/ErrorBoundary'
import ScrollToTop from './components/ScrollToTop'
import { LoadingState } from './components/AsyncState'
import ProtectedRoute from './components/ProtectedRoute'

import './App.css'

// Every page is code-split, so the first paint only ships what the landing
// route needs.
const Home = lazy(() => import('./pages/Home'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const Marketplace = lazy(() => import('./pages/Marketplace'))
const Athletes = lazy(() => import('./pages/Athletes'))
const AthleteProfile = lazy(() => import('./pages/AthleteProfile'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const NotFound = lazy(() => import('./pages/NotFound'))

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ScrollToTop />
        <Navbar />
        <main className="app-main">
          <Suspense fallback={<LoadingState label="Loading..." />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/athletes" element={<Athletes />} />
              <Route path="/marketplace" element={<Marketplace />} />
              <Route path="/athlete/:id" element={<AthleteProfile />} />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </main>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
