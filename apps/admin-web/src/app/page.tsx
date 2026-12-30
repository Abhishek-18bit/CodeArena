'use client';

import { ApiClientError, createApiClient } from '@codearena/api-client';
import {
  Difficulty,
  type AssessmentReportRow,
  type AssessmentSummary,
  type AuditLogItem,
  type CodeSnapshotItem,
  type InterviewRoomData,
  type OrganizationSummary,
  type ProblemSummary,
  type SkillMatrixRow,
  type SystemMetricsData,
} from '@codearena/shared-types';
import { useEffect, useMemo, useState } from 'react';
import { ShowcaseLanding } from '../components/ShowcaseLanding';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000';

type PortalTab =
  | 'assessments'
  | 'playback'
  | 'organizations'
  | 'problems'
  | 'enterprise'
  | 'metrics';

const TABS: Array<{ id: PortalTab; label: string }> = [
  { id: 'assessments', label: 'Assessments & MCQs' },
  { id: 'playback', label: 'Code Playback' },
  { id: 'organizations', label: 'Orgs, Branding & Skills' },
  { id: 'problems', label: 'Problem Bank & Interviews' },
  { id: 'enterprise', label: 'API Keys, Webhooks & Audit' },
  { id: 'metrics', label: 'System Metrics' },
];

function skillHeatStyle(count: number): React.CSSProperties {
  if (count <= 0) return { background: '#1e293b', color: '#64748b' };
  if (count === 1) return { background: '#064e3b', color: '#6ee7b7' };
  if (count <= 3) return { background: '#047857', color: '#ecfdf5' };
  return { background: '#10b981', color: '#022c22' };
}

export default function AdminPortalPage() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tab, setTab] = useState<PortalTab>('assessments');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [orgs, setOrgs] = useState<OrganizationSummary[]>([]);
  const [assessments, setAssessments] = useState<AssessmentSummary[]>([]);
  const [problems, setProblems] = useState<ProblemSummary[]>([]);
  const [interviews, setInterviews] = useState<InterviewRoomData[]>([]);

  // Reports & Invite
  const [selectedReport, setSelectedReport] = useState<{
    assessmentId: string;
    rows: AssessmentReportRow[];
  } | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteAssessmentId, setInviteAssessmentId] = useState('');
  const [lastInviteToken, setLastInviteToken] = useState<string | null>(null);

  // MCQ Builder
  const [mcqAssessmentId, setMcqAssessmentId] = useState('');
  const [mcqQuestion, setMcqQuestion] = useState('');
  const [mcqOptionsText, setMcqOptionsText] = useState('O(1)\nO(log n)\nO(n)\nO(n log n)');
  const [mcqCorrectIndex, setMcqCorrectIndex] = useState(1);
  const [mcqPoints, setMcqPoints] = useState(10);

  // Code Playback
  const [playbackAssessmentId, setPlaybackAssessmentId] = useState('');
  const [attempts, setAttempts] = useState<
    Array<{
      id: string;
      userId: string;
      candidateName: string;
      candidateEmail: string;
      status: string;
      totalScore: number;
      startedAt: string;
    }>
  >([]);
  const [snapshots, setSnapshots] = useState<CodeSnapshotItem[]>([]);
  const [playbackIndex, setPlaybackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Organizations, Branding, Skill Matrix
  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [selectedOrgId, setSelectedOrgId] = useState('');
  const [brandLogoUrl, setBrandLogoUrl] = useState('');
  const [brandColor, setBrandColor] = useState('#3b82f6');
  const [brandSsoDomain, setBrandSsoDomain] = useState('');
  const [brandSsoProvider, setBrandSsoProvider] = useState('SAML');
  const [skillMatrix, setSkillMatrix] = useState<SkillMatrixRow[]>([]);

  // Problem & Live Interview Creation
  const [probSlug, setProbSlug] = useState('');
  const [probTitle, setProbTitle] = useState('');
  const [probDesc, setProbDesc] = useState('');
  const [probDiff, setProbDiff] = useState<Difficulty>(Difficulty.EASY);
  const [probOrgId, setProbOrgId] = useState('');
  const [probSqlSetup, setProbSqlSetup] = useState('');
  const [probSampleIn, setProbSampleIn] = useState('');
  const [probSampleOut, setProbSampleOut] = useState('');
  const [interviewTitle, setInterviewTitle] = useState('');

  // Enterprise API, Bulk Invite, Audit & Metrics
  const [apiKeyName, setApiKeyName] = useState('');
  const [createdApiKey, setCreatedApiKey] = useState<string | null>(null);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [bulkAssessmentId, setBulkAssessmentId] = useState('');
  const [bulkEmails, setBulkEmails] = useState('');
  const [bulkResult, setBulkResult] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [metrics, setMetrics] = useState<SystemMetricsData | null>(null);

  const client = useMemo(
    () =>
      createApiClient({
        baseUrl: API_BASE_URL,
        getAccessToken: () => token,
      }),
    [token],
  );

  useEffect(() => {
    if (!isPlaying || snapshots.length <= 1) return;
    const timer = setInterval(() => {
      setPlaybackIndex((idx) => {
        if (idx + 1 >= snapshots.length) {
          setIsPlaying(false);
          return idx;
        }
        return idx + 1;
      });
    }, 900);
    return () => clearInterval(timer);
  }, [isPlaying, snapshots.length]);

  async function refreshData(activeToken: string) {
    const authed = createApiClient({
      baseUrl: API_BASE_URL,
      getAccessToken: () => activeToken,
    });
    const [orgRes, assessRes, probRes, intRes] = await Promise.allSettled([
      authed.organizations.listMine(),
      authed.assessments.list(),
      authed.problems.list({ limit: 50 }),
      authed.interviews.list(),
    ]);
    if (orgRes.status === 'fulfilled') setOrgs(orgRes.value.data);
    if (assessRes.status === 'fulfilled') setAssessments(assessRes.value.data);
    if (probRes.status === 'fulfilled') setProblems(probRes.value.data.items);
    if (intRes.status === 'fulfilled') setInterviews(intRes.value.data);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await client.auth.login({ email, password });
      const access = res.data.accessToken;
      setToken(access);
      await refreshData(access);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Login failed');
    }
  }

  async function handleInviteCandidate(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteAssessmentId) return;
    setError(null);
    setNotice(null);
    try {
      const res = await client.assessments.invite(inviteAssessmentId, { email: inviteEmail });
      setLastInviteToken(res.data.inviteToken);
      setInviteEmail('');
      setNotice('Candidate invited! Copy the invite token below.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to invite candidate');
    }
  }

  async function handleCreateMcq(e: React.FormEvent) {
    e.preventDefault();
    if (!mcqAssessmentId) return;
    setError(null);
    setNotice(null);
    try {
      const options = mcqOptionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      await client.enterprise.createMcq(mcqAssessmentId, {
        question: mcqQuestion,
        options,
        correctIndex: Number(mcqCorrectIndex),
        points: Number(mcqPoints),
      });
      setMcqQuestion('');
      setNotice('MCQ question added to assessment');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create MCQ');
    }
  }

  async function loadReports(assessmentId: string) {
    setError(null);
    try {
      const res = await client.assessments.reports(assessmentId);
      setSelectedReport({ assessmentId, rows: res.data });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load reports');
    }
  }

  async function loadAttemptsForPlayback(assessmentId: string) {
    setPlaybackAssessmentId(assessmentId);
    setSnapshots([]);
    setPlaybackIndex(0);
    setError(null);
    if (!assessmentId) {
      setAttempts([]);
      return;
    }
    try {
      const res = await client.enterprise.listAttempts(assessmentId);
      setAttempts(res.data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load attempts');
    }
  }

  async function loadSnapshotsForAttempt(attemptId: string) {
    if (!playbackAssessmentId || !attemptId) return;
    setError(null);
    setIsPlaying(false);
    setPlaybackIndex(0);
    try {
      const res = await client.enterprise.playback(playbackAssessmentId, attemptId);
      setSnapshots(res.data);
      setNotice(`Loaded ${res.data.length} keystroke snapshots`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load playback');
    }
  }

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await client.organizations.create({ name: orgName, slug: orgSlug });
      setOrgName('');
      setOrgSlug('');
      setNotice('Organization created');
      if (token) await refreshData(token);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create organization');
    }
  }

  async function handleUpdateBranding(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOrgId) return;
    setError(null);
    setNotice(null);
    try {
      await client.enterprise.updateBranding(selectedOrgId, {
        logoUrl: brandLogoUrl.trim() || null,
        primaryColor: brandColor || null,
        ssoDomain: brandSsoDomain.trim() || null,
        ssoProvider: brandSsoProvider.trim() || null,
      });
      setNotice('Tenant white-label branding & SSO updated');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update branding');
    }
  }

  async function handleLoadSkillMatrix() {
    if (!selectedOrgId) return;
    setError(null);
    try {
      const res = await client.enterprise.skillMatrix(selectedOrgId);
      setSkillMatrix(res.data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load skill matrix');
    }
  }

  async function handleCreateProblem(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await client.problems.create({
        slug: probSlug,
        title: probTitle,
        description: probDesc,
        difficulty: probDiff,
        isPublished: true,
        ...(probOrgId ? { organizationId: probOrgId } : {}),
        ...(probSqlSetup.trim() ? { sqlSetupSql: probSqlSetup.trim() } : {}),
        testCases: [
          {
            input: probSampleIn,
            expectedOutput: probSampleOut,
            isHidden: false,
            orderIndex: 0,
          },
        ],
      } as never);
      setProbSlug('');
      setProbTitle('');
      setProbDesc('');
      setProbSqlSetup('');
      setProbSampleIn('');
      setProbSampleOut('');
      setNotice('Problem published');
      if (token) await refreshData(token);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create problem');
    }
  }

  async function handleCreateInterview(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await client.interviews.create({ title: interviewTitle });
      setInterviewTitle('');
      setNotice(`Live Interview Room created! Share code: ${res.data.code}`);
      if (token) await refreshData(token);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create interview room');
    }
  }

  async function handleCreateApiKey(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOrgId) return;
    setError(null);
    setNotice(null);
    try {
      const res = await client.enterprise.createApiKey(selectedOrgId, apiKeyName);
      setCreatedApiKey(res.data.rawKey);
      setApiKeyName('');
      setNotice('API Key generated! Save it now.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create API key');
    }
  }

  async function handleCreateWebhook(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOrgId) return;
    setError(null);
    setNotice(null);
    try {
      await client.enterprise.createWebhook(selectedOrgId, webhookUrl, [
        'assessment.completed',
        'candidate.scored',
      ]);
      setWebhookUrl('');
      setNotice('Outbound webhook registered');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to register webhook');
    }
  }

  async function handleBulkInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!bulkAssessmentId) return;
    setError(null);
    setNotice(null);
    try {
      const emails = bulkEmails
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await client.enterprise.bulkInvite(bulkAssessmentId, emails);
      setBulkResult(`Invited: ${res.data.invitedCount}, Skipped: ${res.data.skippedCount}`);
      setBulkEmails('');
      setNotice('Bulk invitations sent');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to send bulk invites');
    }
  }

  async function loadAuditLogs() {
    setError(null);
    try {
      const res = await client.enterprise.auditLogs(1, 50);
      setAuditLogs(res.data.items);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load audit logs');
    }
  }

  async function loadMetrics() {
    setError(null);
    try {
      const res = await client.enterprise.metrics();
      setMetrics(res.data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load system metrics');
    }
  }

  if (!token) {
    return (
      <ShowcaseLanding
        email={email}
        password={password}
        error={error}
        onEmailChange={setEmail}
        onPasswordChange={setPassword}
        onSubmit={handleLogin}
      />
    );
  }

  const allSkillTopics = Array.from(
    new Set(skillMatrix.flatMap((row) => Object.keys(row.topics))),
  );
  const currentSnapshot = snapshots[playbackIndex];

  return (
    <div className="portal-shell">
      <aside className="sidebar">
        <div>
          <h1 className="brand-title">CodeArena</h1>
          <p className="brand-sub">Enterprise & Recruiter Portal</p>
        </div>

        <nav className="nav-list">
          {TABS.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`nav-item ${tab === item.id ? 'active' : ''}`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div style={{ marginTop: 'auto' }}>
          <button onClick={() => setToken(null)} className="btn btn-secondary" style={{ width: '100%' }}>
            Sign Out
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <h2 style={{ margin: 0 }}>{TABS.find((t) => t.id === tab)?.label}</h2>
          </div>
          <div className="row-gap">
            <span className="badge badge-success">Connected</span>
          </div>
        </header>

        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Organizations</div>
            <div className="kpi-value">{orgs.length}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Assessments</div>
            <div className="kpi-value">{assessments.length}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Problems</div>
            <div className="kpi-value">{problems.length}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Live Interviews</div>
            <div className="kpi-value">{interviews.length}</div>
          </div>
        </div>

        {error ? <div className="toast-error">{error}</div> : null}
        {notice ? <div className="toast-success">{notice}</div> : null}

        {tab === 'assessments' ? (
          <>
            <section className="card">
              <h2>Assessments ({assessments.length})</h2>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Duration</th>
                    <th>Max Candidates</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {assessments.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <strong>{a.title}</strong>
                        <div style={{ color: 'var(--muted)', fontSize: 12 }}>{a.id}</div>
                      </td>
                      <td>{a.durationMinutes} mins</td>
                      <td>{a.maxCandidates}</td>
                      <td>
                        <div className="row-gap">
                          <button onClick={() => setInviteAssessmentId(a.id)} className="btn btn-secondary">
                            Invite
                          </button>
                          <button onClick={() => setMcqAssessmentId(a.id)} className="btn btn-secondary">
                            Add MCQ
                          </button>
                          <button onClick={() => void loadReports(a.id)} className="btn btn-primary">
                            Report
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <div className="kpi-grid">
              <form onSubmit={handleInviteCandidate} className="card">
                <h3>Invite Candidate</h3>
                <input
                  placeholder="Assessment ID"
                  value={inviteAssessmentId}
                  onChange={(e) => setInviteAssessmentId(e.target.value)}
                  required
                  className="input"
                />
                <input
                  type="email"
                  placeholder="Candidate email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                  className="input"
                />
                <button type="submit" className="btn btn-primary">
                  Send Invite
                </button>
                {lastInviteToken ? <code className="code-viewer" style={{ minHeight: 'auto' }}>{lastInviteToken}</code> : null}
              </form>

              <form onSubmit={handleCreateMcq} className="card">
                <h3>MCQ Question Builder</h3>
                <select
                  value={mcqAssessmentId}
                  onChange={(e) => setMcqAssessmentId(e.target.value)}
                  required
                  className="input"
                >
                  <option value="">Select assessment...</option>
                  {assessments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
                <input
                  placeholder="Question prompt"
                  value={mcqQuestion}
                  onChange={(e) => setMcqQuestion(e.target.value)}
                  required
                  className="input"
                />
                <textarea
                  rows={4}
                  placeholder="One option per line"
                  value={mcqOptionsText}
                  onChange={(e) => setMcqOptionsText(e.target.value)}
                  required
                  className="input"
                />
                <div className="row-gap">
                  <input
                    type="number"
                    min={0}
                    max={5}
                    value={mcqCorrectIndex}
                    onChange={(e) => setMcqCorrectIndex(Number(e.target.value))}
                    placeholder="Correct index (0-based)"
                    className="input"
                    style={{ flex: 1 }}
                  />
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={mcqPoints}
                    onChange={(e) => setMcqPoints(Number(e.target.value))}
                    placeholder="Points"
                    className="input"
                    style={{ flex: 1 }}
                  />
                </div>
                <button type="submit" className="btn btn-primary">
                  Add MCQ Question
                </button>
              </form>
            </div>

            {selectedReport ? (
              <section className="card">
                <div className="row-between">
                  <h3>Candidate Report</h3>
                  <a
                    href={`${API_BASE_URL}/api/v1/assessments/${selectedReport.assessmentId}/reports?format=csv`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary"
                  >
                    Download CSV
                  </a>
                </div>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Candidate</th>
                      <th>Status</th>
                      <th>Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedReport.rows.map((row) => (
                      <tr key={row.candidateEmail}>
                        <td>{row.candidateName ?? row.candidateEmail}</td>
                        <td><span className="badge">{row.status}</span></td>
                        <td>{row.totalScore}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ) : null}
          </>
        ) : null}

        {tab === 'playback' ? (
          <section className="card">
            <h2>Candidate Code Playback Scrubber</h2>
            <div className="row-gap">
              <select
                value={playbackAssessmentId}
                onChange={(e) => void loadAttemptsForPlayback(e.target.value)}
                className="input"
                style={{ flex: 1 }}
              >
                <option value="">Select assessment...</option>
                {assessments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
              <select
                onChange={(e) => void loadSnapshotsForAttempt(e.target.value)}
                className="input"
                style={{ flex: 1 }}
              >
                <option value="">Select candidate attempt ({attempts.length})...</option>
                {attempts.map((att) => (
                  <option key={att.id} value={att.id}>
                    {att.candidateName} ({att.candidateEmail}) — {att.status} · Score {att.totalScore}
                  </option>
                ))}
              </select>
            </div>

            {snapshots.length === 0 ? (
              <p style={{ color: 'var(--muted)', margin: 0 }}>
                Select an assessment and candidate attempt to scrub through captured coding snapshots.
              </p>
            ) : (
              <>
                <div className="row-between">
                  <div className="row-gap">
                    <button
                      onClick={() => setIsPlaying((p) => !p)}
                      className="btn btn-primary"
                    >
                      {isPlaying ? 'Pause' : 'Play'}
                    </button>
                    <span className="badge">
                      Snapshot {playbackIndex + 1} / {snapshots.length}
                    </span>
                    <span className="badge">
                      {currentSnapshot?.language.toUpperCase()}
                    </span>
                  </div>
                  <span style={{ color: 'var(--muted)', fontSize: 13 }}>
                    {currentSnapshot ? new Date(currentSnapshot.capturedAt).toLocaleString() : ''}
                  </span>
                </div>

                <input
                  type="range"
                  min={0}
                  max={Math.max(0, snapshots.length - 1)}
                  value={playbackIndex}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setPlaybackIndex(Number(e.target.value));
                  }}
                  style={{ width: '100%' }}
                />

                <pre className="code-viewer">{currentSnapshot?.sourceCode ?? ''}</pre>
              </>
            )}
          </section>
        ) : null}

        {tab === 'organizations' ? (
          <>
            <div className="kpi-grid">
              <section className="card">
                <h3>Organizations ({orgs.length})</h3>
                <select
                  value={selectedOrgId}
                  onChange={(e) => setSelectedOrgId(e.target.value)}
                  className="input"
                >
                  <option value="">Select active organization...</option>
                  {orgs.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} ({o.slug}) — {o.role}
                    </option>
                  ))}
                </select>
                <form onSubmit={handleCreateOrg} style={{ display: 'grid', gap: 10 }}>
                  <input
                    placeholder="New Organization Name"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    required
                    className="input"
                  />
                  <input
                    placeholder="slug-name"
                    value={orgSlug}
                    onChange={(e) => setOrgSlug(e.target.value)}
                    required
                    className="input"
                  />
                  <button type="submit" className="btn btn-primary">
                    Create Organization
                  </button>
                </form>
              </section>

              <form onSubmit={handleUpdateBranding} className="card">
                <h3>Tenant White-Label Branding & SSO</h3>
                <input
                  placeholder="Logo URL (https://...)"
                  value={brandLogoUrl}
                  onChange={(e) => setBrandLogoUrl(e.target.value)}
                  className="input"
                />
                <div className="row-gap">
                  <label style={{ fontSize: 13, color: 'var(--muted)' }}>Primary Accent:</label>
                  <input
                    type="color"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                  />
                  <span className="badge" style={{ borderColor: brandColor, color: brandColor }}>
                    {brandColor} Preview
                  </span>
                </div>
                <input
                  placeholder="SSO Domain (e.g. acme.com)"
                  value={brandSsoDomain}
                  onChange={(e) => setBrandSsoDomain(e.target.value)}
                  className="input"
                />
                <input
                  placeholder="SSO Provider (SAML / OIDC)"
                  value={brandSsoProvider}
                  onChange={(e) => setBrandSsoProvider(e.target.value)}
                  className="input"
                />
                <button type="submit" className="btn btn-primary" disabled={!selectedOrgId}>
                  Save Branding & SSO
                </button>
              </form>
            </div>

            <section className="card">
              <div className="row-between">
                <h3>Organization Skill Matrix Heatmap</h3>
                <button
                  onClick={() => void handleLoadSkillMatrix()}
                  disabled={!selectedOrgId}
                  className="btn btn-secondary"
                >
                  Load Skill Matrix
                </button>
              </div>
              {skillMatrix.length === 0 ? (
                <p style={{ color: 'var(--muted)', margin: 0 }}>
                  Select an organization and click Load Skill Matrix to inspect solved counts per topic.
                </p>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Solved</th>
                      {allSkillTopics.map((topic) => (
                        <th key={topic}>{topic}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {skillMatrix.map((row) => (
                      <tr key={row.userId}>
                        <td>
                          <strong>{row.name}</strong>
                          <div style={{ fontSize: 12, color: 'var(--muted)' }}>{row.email}</div>
                        </td>
                        <td><strong>{row.solvedCount}</strong></td>
                        {allSkillTopics.map((topic) => {
                          const cnt = row.topics[topic] ?? 0;
                          return (
                            <td key={topic}>
                              <span className="heat-pill" style={skillHeatStyle(cnt)}>
                                {cnt}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </>
        ) : null}

        {tab === 'problems' ? (
          <div className="kpi-grid">
            <form onSubmit={handleCreateProblem} className="card">
              <h3>Publish Coding Problem (Public or Private Org Bank)</h3>
              <select
                value={probOrgId}
                onChange={(e) => setProbOrgId(e.target.value)}
                className="input"
              >
                <option value="">Public Global Problem Library</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    Private Bank: {o.name}
                  </option>
                ))}
              </select>
              <input
                placeholder="Slug (e.g. reverse-string)"
                value={probSlug}
                onChange={(e) => setProbSlug(e.target.value)}
                required
                className="input"
              />
              <input
                placeholder="Title"
                value={probTitle}
                onChange={(e) => setProbTitle(e.target.value)}
                required
                className="input"
              />
              <select
                value={probDiff}
                onChange={(e) => setProbDiff(e.target.value as Difficulty)}
                className="input"
              >
                <option value={Difficulty.EASY}>EASY</option>
                <option value={Difficulty.MEDIUM}>MEDIUM</option>
                <option value={Difficulty.HARD}>HARD</option>
              </select>
              <textarea
                placeholder="Markdown description (min 10 chars)"
                value={probDesc}
                onChange={(e) => setProbDesc(e.target.value)}
                required
                rows={4}
                className="input"
              />
              <textarea
                placeholder="Optional SQL Setup DDL / Inserts (for SQLite SQL problems)"
                value={probSqlSetup}
                onChange={(e) => setProbSqlSetup(e.target.value)}
                rows={3}
                className="input"
              />
              <textarea
                placeholder="Sample stdin"
                value={probSampleIn}
                onChange={(e) => setProbSampleIn(e.target.value)}
                className="input"
              />
              <textarea
                placeholder="Sample expected output"
                value={probSampleOut}
                onChange={(e) => setProbSampleOut(e.target.value)}
                className="input"
              />
              <button type="submit" className="btn btn-primary">
                Publish Problem
              </button>
            </form>

            <section className="card">
              <h3>Live 1-on-1 Interview Launcher</h3>
              <form onSubmit={handleCreateInterview} style={{ display: 'grid', gap: 10 }}>
                <input
                  placeholder="Session title (e.g. Backend Pairing Screen)"
                  value={interviewTitle}
                  onChange={(e) => setInterviewTitle(e.target.value)}
                  required
                  className="input"
                />
                <button type="submit" className="btn btn-primary">
                  Launch Live Interview Room
                </button>
              </form>
              {interviews.map((room) => (
                <div key={room.id} className="row-between" style={{ padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                  <div>
                    <strong>{room.title}</strong>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>Code: {room.code}</div>
                  </div>
                  <span className="badge badge-success">{room.status}</span>
                </div>
              ))}
            </section>
          </div>
        ) : null}

        {tab === 'enterprise' ? (
          <>
            <div className="card">
              <h3>API Keys & Outbound Webhooks</h3>
              <select
                value={selectedOrgId}
                onChange={(e) => setSelectedOrgId(e.target.value)}
                className="input"
              >
                <option value="">Select organization...</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.slug})
                  </option>
                ))}
              </select>

              <form onSubmit={handleCreateApiKey} className="row-gap">
                <input
                  placeholder="API Key Name (e.g. Greenhouse ATS)"
                  value={apiKeyName}
                  onChange={(e) => setApiKeyName(e.target.value)}
                  required
                  className="input"
                  style={{ flex: 1 }}
                />
                <button type="submit" className="btn btn-primary">
                  Generate API Key
                </button>
              </form>
              {createdApiKey ? <code className="code-viewer" style={{ minHeight: 'auto' }}>{createdApiKey}</code> : null}

              <form onSubmit={handleCreateWebhook} className="row-gap">
                <input
                  type="url"
                  placeholder="Webhook URL (https://...)"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  required
                  className="input"
                  style={{ flex: 1 }}
                />
                <button type="submit" className="btn btn-primary">
                  Add Webhook
                </button>
              </form>
            </div>

            <form onSubmit={handleBulkInvite} className="card">
              <h3>Bulk Candidate Invite (CSV / Emails)</h3>
              <select
                value={bulkAssessmentId}
                onChange={(e) => setBulkAssessmentId(e.target.value)}
                required
                className="input"
              >
                <option value="">Select assessment...</option>
                {assessments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
              <textarea
                placeholder="Paste candidate emails separated by commas or newlines"
                value={bulkEmails}
                onChange={(e) => setBulkEmails(e.target.value)}
                required
                rows={4}
                className="input"
              />
              <button type="submit" className="btn btn-primary">
                Send Bulk Invites
              </button>
              {bulkResult ? <div className="toast-success">{bulkResult}</div> : null}
            </form>

            <section className="card">
              <div className="row-between">
                <h3>Compliance Audit Logs</h3>
                <button onClick={() => void loadAuditLogs()} className="btn btn-secondary">
                  Load Audit Logs
                </button>
              </div>
              {auditLogs.length === 0 ? (
                <p style={{ color: 'var(--muted)', margin: 0 }}>Click Load Audit Logs to inspect recent security events.</p>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Action</th>
                      <th>Entity</th>
                      <th>Actor</th>
                      <th>Timestamp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td><strong>{log.action}</strong></td>
                        <td>{log.entityType} ({log.entityId ?? 'n/a'})</td>
                        <td>{log.userId ?? 'system'}</td>
                        <td>{new Date(log.createdAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </>
        ) : null}

        {tab === 'metrics' ? (
          <section className="card">
            <div className="row-between">
              <h3>System Metrics & BullMQ Health</h3>
              <button onClick={() => void loadMetrics()} className="btn btn-primary">
                Refresh Metrics
              </button>
            </div>
            {!metrics ? (
              <p style={{ color: 'var(--muted)', margin: 0 }}>
                Click Refresh Metrics to query process and BullMQ worker telemetry.
              </p>
            ) : (
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-label">Uptime</div>
                  <div className="kpi-value">{metrics.uptimeSeconds}s</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Memory RSS / Heap</div>
                  <div className="kpi-value" style={{ fontSize: '1.2rem' }}>
                    {metrics.memoryRssMb} / {metrics.heapUsedMb} MB
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Submission Queue</div>
                  <div style={{ marginTop: 8, fontSize: 13 }}>
                    waiting: {metrics.queues.submission.waiting} · active: {metrics.queues.submission.active} · completed: {metrics.queues.submission.completed}
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Notification Queue</div>
                  <div style={{ marginTop: 8, fontSize: 13 }}>
                    waiting: {metrics.queues.notification.waiting} · active: {metrics.queues.notification.active} · completed: {metrics.queues.notification.completed}
                  </div>
                </div>
              </div>
            )}
          </section>
        ) : null}
      </main>
    </div>
  );
}
