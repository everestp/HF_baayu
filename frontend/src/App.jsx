import Layout from "./components/layout/Layout";
import {Routes, Route} from "react-router-dom";
import HomePage from "./pages/HomePage";
import AboutPage from "./pages/AboutPage"
import ContactPage from "./pages/ContactPage"
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage"
import IOTSimulator from "./pages/IOTSimulator";
import DashboardPage from "./pages/DashboardPage";
import ApiDocsPage from "./pages/ApiDocsPage";
import MapPage from "./pages/MapPage";
import NetworkPage from "./pages/NetworkPage";

function App(){
  return (
  <Layout>
  <Routes>
    <Route path="/" element={<HomePage />} />
      <Route path="/dashboard" element={<DashboardPage />} />
       <Route path="/map" element={<MapPage />} />

  <Route path="/login" element={<LoginPage/>} />
  <Route path="/signup" element={<SignupPage/>} />
    <Route path="/about" element={<AboutPage />} />


    <Route path="/contact" element={<ContactPage/>} />
    <Route path="/docs" element={<ApiDocsPage />} />

    <Route path="/simulate" element={<IOTSimulator />} />
    <Route path="/network" element={<NetworkPage />} />
  </Routes>

  </Layout>
  )
}
export default App;
