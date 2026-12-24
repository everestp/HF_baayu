import Layout from "./components/layout/layout";
import {Routes, Route} from "react-router-dom";
import HomePage from "./pages/HomePage";

function App(){
  return (
  <Layout>
  <Routes>
    <Route path="/" element={<HomePage />} />
  </Routes>

  </Layout>
  )
}
export default App;

