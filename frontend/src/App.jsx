import React, { useState } from 'react';
import HomePage from './HomePage';
import ClickAuditPage from './ClickAuditPage';
import ImgAuditPage from './ImgAuditPage';
import './App.css';

function App() {
  const [currentPage, setCurrentPage] = useState('home');

  const handleNavigate = (page) => {
    setCurrentPage(page);
    window.scrollTo(0, 0);
  };

  const handleNavigateHome = () => {
    setCurrentPage('home');
    window.scrollTo(0, 0);
  };

  return (
    <>
      {currentPage === 'home' && <HomePage onNavigate={handleNavigate} />}
      {currentPage === 'click' && <ClickAuditPage onNavigateHome={handleNavigateHome} />}
      {currentPage === 'img' && <ImgAuditPage onNavigateHome={handleNavigateHome} />}
    </>
  );
}

export default App;
