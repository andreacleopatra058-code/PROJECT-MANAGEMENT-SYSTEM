import { ConfigProvider } from 'antd';
import { BrowserRouter } from 'react-router-dom';
import { AuthenticatedDocumentViewerHost } from './components/document-viewer/AuthenticatedDocumentViewerHost';
import { UIProvider } from './context/UIContext';
import AppRoutes from './routes/AppRoutes';
import { antdTheme } from './theme/antdTheme';

function App() {
  return (
    <ConfigProvider theme={antdTheme}>
      <UIProvider>
        <BrowserRouter>
          <AppRoutes />
          <AuthenticatedDocumentViewerHost />
        </BrowserRouter>
      </UIProvider>
    </ConfigProvider>
  );
}

export default App;
