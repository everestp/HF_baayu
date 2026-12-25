import Layout from "./components/layout/Layout";
import {Routes, Route} from "react-router-dom";
import HomePage from "./pages/HomePage";
import AboutPage from "./pages/AboutPage"
import ContactPage from "./pages/ContactPage"
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage"
import IOTSimulator from "./pages/IOTSimulator";
import DashboardPage from "./pages/DashboardPage";
import APIDocsPage from "./pages/ApiDocsPage";

function App(){
  return (
  <Layout>
  <Routes>
    <Route path="/" element={<HomePage />} />
      <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/about" element={<AboutPage />} />
    <Route path="/contact" element={<ContactPage/>} />
    <Route path="/docs" element={<ApiDocsPage />} />
  <Route path="/login" element={<LoginPage/>} />
  <Route path="/signup" element={<SignupPage/>} />
    <Route path="/simulate" element={<IOTSimulator />} />
  </Routes>

  </Layout>
  )
}
export default App;
