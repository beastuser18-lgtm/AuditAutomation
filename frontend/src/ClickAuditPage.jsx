import React, { useState } from 'react';
import './AuditPage.css';

function ClickAuditPage({ onNavigateHome }) {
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
      const response = await fetch(`${apiUrl}/api/click-audit`, {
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
      element.download = `click-audit-report-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'SUCCESS': return '#10b981';
      case 'FAILURE': return '#ef4444';
      case 'ERROR': return '#f59e0b';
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
          <h1>Click Audit Report Generator</h1>
          <p>Analyze clickable elements and audit user interactions on web pages</p>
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
                      Generating...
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
              <h2>Audit Report</h2>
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
                Details ({report.results.length})
              </button>
            </div>

            {activeTab === 'summary' && (
              <div className="summary-grid">
                <div className="summary-card total">
                  <div className="card-label">Total Elements</div>
                  <div className="card-value">{report.summary.total}</div>
                </div>
                <div className="summary-card success">
                  <div className="card-label">Success</div>
                  <div className="card-value">{report.summary.success}</div>
                  <div className="card-percentage">
                    {((report.summary.success / report.summary.total) * 100).toFixed(1)}%
                  </div>
                </div>
                <div className="summary-card failure">
                  <div className="card-label">Failure</div>
                  <div className="card-value">{report.summary.failure}</div>
                  <div className="card-percentage">
                    {((report.summary.failure / report.summary.total) * 100).toFixed(1)}%
                  </div>
                </div>
                <div className="summary-card error">
                  <div className="card-label">Error</div>
                  <div className="card-value">{report.summary.error}</div>
                  <div className="card-percentage">
                    {((report.summary.error / report.summary.total) * 100).toFixed(1)}%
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
                      All ({report.results.length})
                    </button>
                    <button
                      className={`filter-btn success ${filterStatus === 'SUCCESS' ? 'active' : ''}`}
                      onClick={() => setFilterStatus('SUCCESS')}
                    >
                      ✓ Success ({report.summary.success})
                    </button>
                    <button
                      className={`filter-btn failure ${filterStatus === 'FAILURE' ? 'active' : ''}`}
                      onClick={() => setFilterStatus('FAILURE')}
                    >
                      ✗ Failure ({report.summary.failure})
                    </button>
                    <button
                      className={`filter-btn error ${filterStatus === 'ERROR' ? 'active' : ''}`}
                      onClick={() => setFilterStatus('ERROR')}
                    >
                      ⚠ Error ({report.summary.error})
                    </button>
                  </div>
                </div>
                <div className="table-wrapper">
                  <table className="results-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Element ID / Selector</th>
                        <th>Text</th>
                        <th>Tag</th>
                        <th>Detected Actions</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.results
                        .filter(result => filterStatus === 'ALL' || result.status === filterStatus)
                        .map((result, idx) => (
                          <tr key={idx}>
                            <td className="index-cell">{idx + 1}</td>
                            <td className="truncate">{result.element?.id || result.element?.selector || '-'}</td>
                            <td className="truncate">{result.element?.text || '-'}</td>
                            <td className="tag-cell">{result.element?.tag || '-'}</td>
                            <td className="actions-cell">
                              {result.element?.detectedActions && result.element.detectedActions.length > 0 ? (
                                <div className="actions-list">
                                  {result.element.detectedActions.map((action, actionIdx) => (
                                    <span key={actionIdx} className="action-badge">{action}</span>
                                  ))}
                                </div>
                              ) : (
                                <span>-</span>
                              )}
                            </td>
                            <td>
                              <span
                                className="status-badge"
                                style={{ color: getStatusColor(result.status) }}
                              >
                                {result.status}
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
            <div className="empty-icon">🔍</div>
            <h3>No Report Generated Yet</h3>
            <p>Enter a URL and click "Generate Report" to analyze clickable elements on a page</p>
          </div>
        )}
      </main>

      <footer className="audit-footer">
        <p>&copy; 2026 Audit Automation Tool.</p>
      </footer>
    </div>
  );
}

export default ClickAuditPage;
