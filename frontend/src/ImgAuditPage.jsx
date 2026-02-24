import React, { useState } from 'react';
import './AuditPage.css';

function ImgAuditPage({ onNavigateHome }) {
  const [url, setUrl] = useState('https://www.bajajfinserv.in/personal-loan');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('summary');
  const [filterStatus, setFilterStatus] = useState('ALL');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setReport(null);

    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001';
      const response = await fetch(`${apiUrl}/api/img-audit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to generate report: ${response.statusText}`);
      }

      const data = await response.json();
      setReport(data);
      setActiveTab('summary');
    } catch (err) {
      setError(err.message || 'An error occurred while generating the report');
      console.error('Audit error:', err);
    } finally {
      setLoading(false);
    }
  };

  const downloadReport = () => {
    if (report) {
      const element = document.createElement('a');
      const file = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      element.href = URL.createObjectURL(file);
      element.download = `img-audit-report-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'PASS': return '#10b981';
      case 'FAIL': return '#ef4444';
      case 'WARNING': return '#f59e0b';
      default: return '#6b7280';
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'Critical': return '#dc2626';
      case 'High': return '#ea580c';
      case 'Medium': return '#f59e0b';
      case 'Low': return '#3b82f6';
      default: return '#6b7280';
    }
  };

  return (
    <div className="audit-page-container">
      <header className="audit-header">
        <div className="header-content">
          <div className="header-back">
            <button className="back-btn" onClick={onNavigateHome}>← Back to Home</button>
          </div>
          <h1>Image Audit Report Generator</h1>
          <p>Scan and validate all images on web pages, check loading and accessibility</p>
        </div>
      </header>

      <main className="audit-main">
        <div className="form-section">
          <form onSubmit={handleSubmit} className="audit-form">
            <div className="form-group">
              <label htmlFor="url">Enter URL to Audit</label>
              <div className="input-wrapper">
                <input
                  id="url"
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://example.com"
                  required
                  disabled={loading}
                  className="url-input"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className={`submit-btn ${loading ? 'loading' : ''}`}
                >
                  {loading ? (
                    <>
                      <span className="spinner"></span>
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <span>Generate Report</span>
                      <span className="arrow">→</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {error && (
            <div className="error-alert">
              <span className="error-icon">⚠️</span>
              <span>{error}</span>
            </div>
          )}
        </div>

        {report && (
          <div className="report-section">
            <div className="report-header">
              <h2>Image Audit Report</h2>
              <button onClick={downloadReport} className="download-btn">
                📥 Download Report
              </button>
            </div>

            <div className="tabs">
              <button
                className={`tab ${activeTab === 'summary' ? 'active' : ''}`}
                onClick={() => setActiveTab('summary')}
              >
                Summary
              </button>
              <button
                className={`tab ${activeTab === 'details' ? 'active' : ''}`}
                onClick={() => setActiveTab('details')}
              >
                Details ({report.images.length})
              </button>
            </div>

            {activeTab === 'summary' && (
              <div className="summary-grid">
                <div className="summary-card total">
                  <div className="card-label">Total Images</div>
                  <div className="card-value">{report.summary.total}</div>
                </div>
                <div className="summary-card success">
                  <div className="card-label">Pass</div>
                  <div className="card-value">{report.summary.pass}</div>
                  <div className="card-percentage">
                    {((report.summary.pass / report.summary.total) * 100).toFixed(1)}%
                  </div>
                </div>
                <div className="summary-card error">
                  <div className="card-label">Warning</div>
                  <div className="card-value">{report.summary.warning}</div>
                  <div className="card-percentage">
                    {((report.summary.warning / report.summary.total) * 100).toFixed(1)}%
                  </div>
                </div>
                <div className="summary-card failure">
                  <div className="card-label">Fail</div>
                  <div className="card-value">{report.summary.fail}</div>
                  <div className="card-percentage">
                    {((report.summary.fail / report.summary.total) * 100).toFixed(1)}%
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'details' && (
              <div className="details-section">
                <div className="filter-controls">
                  <span className="filter-label">Filter by Status:</span>
                  <div className="filter-buttons">
                    <button
                      className={`filter-btn ${filterStatus === 'ALL' ? 'active' : ''}`}
                      onClick={() => setFilterStatus('ALL')}
                    >
                      All ({report.images.length})
                    </button>
                    <button
                      className={`filter-btn success ${filterStatus === 'PASS' ? 'active' : ''}`}
                      onClick={() => setFilterStatus('PASS')}
                    >
                      ✓ Pass ({report.summary.pass})
                    </button>
                    <button
                      className={`filter-btn error ${filterStatus === 'WARNING' ? 'active' : ''}`}
                      onClick={() => setFilterStatus('WARNING')}
                    >
                      ⚠ Warning ({report.summary.warning})
                    </button>
                    <button
                      className={`filter-btn failure ${filterStatus === 'FAIL' ? 'active' : ''}`}
                      onClick={() => setFilterStatus('FAIL')}
                    >
                      ✗ Fail ({report.summary.fail})
                    </button>
                  </div>
                </div>
                <div className="table-wrapper">
                  <table className="results-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Image URL</th>
                        <th>Alt Text</th>
                        <th>Dimensions</th>
                        <th>Loaded</th>
                        <th>Issues</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.images
                        .filter(img => filterStatus === 'ALL' || img.status === filterStatus)
                        .map((img, idx) => (
                          <tr key={idx}>
                            <td className="index-cell">{idx + 1}</td>
                            <td className="truncate" title={img.src}>{img.src || '-'}</td>
                            <td className="truncate" title={img.alt}>{img.alt || '-'}</td>
                            <td className="tag-cell">{img.naturalWidth && img.naturalHeight ? `${img.naturalWidth}x${img.naturalHeight}` : '-'}</td>
                            <td>{img.loaded ? '✓' : '✗'}</td>
                            <td className="actions-cell">
                              {img.issues && img.issues.length > 0 ? (
                                <div className="actions-list">
                                  {img.issues.map((issue, issueIdx) => (
                                    <span key={issueIdx} className="action-badge">{issue}</span>
                                  ))}
                                </div>
                              ) : (
                                <span>-</span>
                              )}
                            </td>
                            <td>
                              <span
                                className="status-badge"
                                style={{ color: getStatusColor(img.status) }}
                              >
                                {img.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {!report && !loading && (
          <div className="empty-state">
            <div className="empty-icon">🖼️</div>
            <h3>No Report Generated Yet</h3>
            <p>Enter a URL and click "Generate Report" to analyze all images on a page</p>
          </div>
        )}
      </main>

      <footer className="audit-footer">
        <p>&copy; 2026 Audit Automation Tool.</p>
      </footer>
    </div>
  );
}

export default ImgAuditPage;
