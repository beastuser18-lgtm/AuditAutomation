import React from 'react';
import './HomePage.css';

function HomePage({ onNavigate }) {
  return (
    <div className="home-container">
      <header className="home-header">
        <div className="header-content">
          <h1>Audit Automation</h1>
          <p>Professional website audit tools for quality assurance</p>
        </div>
      </header>

      <main className="home-main">
        <div className="navigation-section">
          <div className="nav-card click-audit-card" onClick={() => onNavigate('click')}>
            <div className="card-icon">🖱️</div>
            <h2>Click Audit</h2>
            <p>Analyze clickable elements and audit user interactions on web pages</p>
            <button className="nav-button">Open Click Audit →</button>
          </div>

          <div className="nav-card img-audit-card" onClick={() => onNavigate('img')}>
            <div className="card-icon">🖼️</div>
            <h2>Image Audit</h2>
            <p>Scan and validate all images on web pages, check loading and accessibility</p>
            <button className="nav-button">Open Image Audit →</button>
          </div>
        </div>

        <section className="features-section">
          <h2>Features</h2>
          <div className="features-grid">
            <div className="feature-item">
              <span className="feature-icon">✓</span>
              <h3>Comprehensive Analysis</h3>
              <p>Deep dive into page elements and performance metrics</p>
            </div>
            <div className="feature-item">
              <span className="feature-icon">📊</span>
              <h3>Detailed Reports</h3>
              <p>Generate downloadable audit reports with actionable insights</p>
            </div>
            <div className="feature-item">
              <span className="feature-icon">⚡</span>
              <h3>Real-time Results</h3>
              <p>Get instant feedback on your website quality</p>
            </div>
            <div className="feature-item">
              <span className="feature-icon">🔒</span>
              <h3>Secure & Fast</h3>
              <p>Enterprise-grade analysis with optimized performance</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <p>&copy; 2026 Audit Automation Tool. Professional quality assurance.</p>
      </footer>
    </div>
  );
}

export default HomePage;
