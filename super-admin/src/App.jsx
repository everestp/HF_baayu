import { Routes, Route } from 'react-router-dom'
import Layout from './components/layout/Layout'

import SuperAdminPage from './pages/SuperAdminPage'

import { Toaster } from "react-hot-toast";

export default function App() {
  return (
    <Layout>


      <Toaster
        position="top-right"
        reverseOrder={false}
        toastOptions={{
          duration: 3000,
          style: {
            background: "#111",
            color: "#fff",
            borderRadius: "10px",
          },
          success: {
            style: {
              background: "#16a34a",
            },
          },
          error: {
            style: {
              background: "#dc2626",
            },
          },
        }}
      />

    <SuperAdminPage/>

    </Layout>
  )
}
