import Layout from "./components/layout/Layout";
import {Routes, Route} from "react-router-dom";
import HomePage from "./pages/HomePage";
import AboutPage from "./pages/AboutPage"
import ContactPage from "./pages/ContactPage"
import LoginPage from "./pages/LoginPage";

function App(){
  return (
  <Layout>
  <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/about" element={<AboutPage />} />
    <Route path="/contact" element={<ContactPage/>} />
  <Route path="/login" element={<LoginPage/>} />
  </Routes>

  </Layout>
  )
}
export default App;
