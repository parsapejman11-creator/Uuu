import React, { useMemo } from 'react';
import {
  MAP_LIST,
  computeMatchSummaryStats,
  getTeamColor,
  getTeamNameFa,
  resolveMapVoteWinner,
  type MapId,
  type TeamId,
} from '../game/rules';
import type { AuthoritativeRoomState } from '../game/peerOnline';
import type { OnlineRoomSummary } from './OnlineModal';

export interface PostMatchResultOverlayProps {
  onlineRoom: OnlineRoomSummary;
  localOnlinePlayerId: string | null;
  onVoteMap: (mapId: MapId) => void;
  onVoteRematch: (ready: boolean) => void;
  onExit: () => void;
}

export const PostMatchResultOverlay: React.FC<PostMatchResultOverlayProps> = React.memo(
  ({ onlineRoom, localOnlinePlayerId, onVoteMap, onVoteRematch, onExit }) => {
    const activePlayers = useMemo(
      () => onlineRoom.players.filter((p) => !p.disconnected && !p.isBot),
      [onlineRoom.players]
    );
    const readyIds = useMemo(
      () => new Set(onlineRoom.rematchReadyPlayerIds || []),
      [onlineRoom.rematchReadyPlayerIds]
    );
    const readyCount = activePlayers.filter((p) => readyIds.has(p.id)).length;
    const iAmReady = Boolean(localOnlinePlayerId && readyIds.has(localOnlinePlayerId));
    const winnerTeam: TeamId = onlineRoom.matchWinnerTeam || 'alpha';
    const voteRes = useMemo(
      () => resolveMapVoteWinner(onlineRoom as unknown as AuthoritativeRoomState),
      [onlineRoom]
    );
    const myMapVote = localOnlinePlayerId ? onlineRoom.mapVotes?.[localOnlinePlayerId] : undefined;
    const winningMapName = (
      MAP_LIST.find((m) => m.id === voteRes.winnerMapId)?.nameFa || ''
    ).split(' (')[0];

    const summaryStats = useMemo(
      () =>
        computeMatchSummaryStats(
          onlineRoom.players.map((p) => ({
            id: p.id,
            name: p.name,
            team: p.team || 'alpha',
            kills: p.kills,
            deaths: p.deaths ?? 0,
            shotsFired: p.shotsFired ?? 0,
            shotsHit: p.shotsHit ?? 0,
            headshots: p.headshots ?? 0,
            score: p.score ?? 0,
          }))
        ),
      [onlineRoom.players]
    );

    const alphaScore = onlineRoom.alphaScore ?? 0;
    const bravoScore = onlineRoom.bravoScore ?? 0;

    return (
      <div
        className="match-result-overlay"
        data-testid="match-result-overlay"
        role="dialog"
        aria-modal="true"
        aria-label="پایان مسابقه · خلاصه آمار"
        dir="rtl"
      >
        <div className="match-result-card">
          {/* Top Header: Winner Highlight + Pro Alpha VS Bravo Scoreboard */}
          <div className="mr-header">
            <div className="mr-header-title-block">
              <span className="mr-kicker">پایان مسابقه · خلاصه آمار</span>
              <div
                className={`mr-winner is-${winnerTeam}`}
                data-testid="post-match-winner"
              >
                <svg
                  className="mr-trophy-icon"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                  <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                  <path d="M4 22h16" />
                  <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
                  <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
                  <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
                </svg>
                <span>برنده: {getTeamNameFa(winnerTeam)}</span>
              </div>
            </div>

            <div className="mr-scoreboard-bar" data-testid="post-match-scoreboard">
              <div className={`mr-sb-team is-alpha${winnerTeam === 'alpha' ? ' is-winner' : ''}`}>
                <span className="mr-sb-team-name">آلفا</span>
                <strong className="mr-sb-team-score" dir="ltr">
                  {alphaScore}
                </strong>
              </div>
              <div className="mr-sb-vs" aria-hidden="true">
                VS
              </div>
              <div className={`mr-sb-team is-bravo${winnerTeam === 'bravo' ? ' is-winner' : ''}`}>
                <strong className="mr-sb-team-score" dir="ltr">
                  {bravoScore}
                </strong>
                <span className="mr-sb-team-name">براوو</span>
              </div>
            </div>
          </div>

          {/* 2-Column Landscape Body (fits mobile landscape cleanly without scroll) */}
          <div className="mr-body-grid">
            {/* Primary Column: MVP Spotlight + Tabular Players Stats Table */}
            <div className="mr-main-col">
              {summaryStats.mvp && (
                <div className="mr-mvp-banner" data-testid="post-match-mvp-banner">
                  <div className="mr-mvp-lead">
                    <span className="mr-mvp-crown" aria-hidden="true">
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14" />
                      </svg>
                    </span>
                    <span className="mr-mvp-label">بهترین بازیکن</span>
                    <span className="mr-mvp-pill">MVP</span>
                    <strong
                      className="mr-mvp-name"
                      style={{ color: getTeamColor(summaryStats.mvp.team) }}
                    >
                      <bdi>{summaryStats.mvp.name}</bdi>
                    </strong>
                  </div>

                  <div className="mr-mvp-stats">
                    <span className="mr-mvp-stat-chip">
                      <b dir="ltr">{summaryStats.mvp.kills}</b> کشتن
                    </span>
                    <span className="mr-mvp-stat-chip">
                      دقت <b dir="ltr">{summaryStats.mvp.accuracyPct}%</b>
                    </span>
                    <span className="mr-mvp-stat-chip">
                      <b dir="ltr">{summaryStats.mvp.headshots}</b> هدشات
                    </span>
                  </div>
                </div>
              )}

              <div className="mr-table-wrap">
                <table className="sb-table mr-table" data-testid="post-match-stats-table">
                  <thead>
                    <tr>
                      <th>بازیکن</th>
                      <th>تیم</th>
                      <th>کشتن</th>
                      <th>مرگ</th>
                      <th>دقت</th>
                      <th>هدشات</th>
                      <th>وضعیت</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summaryStats.rows.map((row) => {
                      const rawP = onlineRoom.players.find((pl) => pl.id === row.id);
                      const isReady = readyIds.has(row.id);
                      return (
                        <tr key={row.id} className={row.isMvp ? 'mr-row-mvp' : undefined}>
                          <td className="sb-name-cell">
                            <span
                              className="sb-dot"
                              style={{ background: getTeamColor(row.team) }}
                            />
                            <span className="mr-player-name">
                              <bdi>{row.name}</bdi>
                            </span>
                            {row.isMvp && <span className="sb-tag mr-mvp-tag">MVP</span>}
                          </td>
                          <td
                            className="mr-team-cell"
                            style={{ color: getTeamColor(row.team) }}
                          >
                            {row.team === 'alpha' ? 'آلفا' : 'براوو'}
                          </td>
                          <td className="sb-num mr-num" dir="ltr">
                            {row.kills}
                          </td>
                          <td className="sb-num mr-num" dir="ltr">
                            {row.deaths}
                          </td>
                          <td className="sb-num mr-num" dir="ltr">
                            {row.accuracyPct}%
                          </td>
                          <td className="sb-num mr-num" dir="ltr">
                            {row.headshots}
                          </td>
                          <td
                            className={`sb-num mr-status-cell${
                              rawP?.disconnected
                                ? ' is-off'
                                : isReady
                                  ? ' is-ready'
                                  : ' is-wait'
                            }`}
                          >
                            {rawP?.disconnected ? 'قطع' : isReady ? 'آماده' : 'منتظر'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Secondary Column: Compact Map Voting + Rematch / Exit Actions */}
            <div className="mr-side-col">
              <div className="map-vote-box mr-vote-box" data-testid="rematch-map-vote-bar">
                <div className="map-vote-header">
                  <span>رأی‌گیری مپ ({voteRes.totalVotes} رأی)</span>
                  <span className="map-vote-status">
                    {voteRes.totalVotes === 0
                      ? 'انتخاب با میزبان در تساوی'
                      : voteRes.isTie
                        ? `تساوی · ${winningMapName}`
                        : `بعدی: ${winningMapName}`}
                  </span>
                </div>
                <div className="map-vote-grid mr-vote-grid">
                  {MAP_LIST.map((m) => {
                    const count = voteRes.counts[m.id] || 0;
                    const voted = myMapVote === m.id;
                    const leading = voteRes.totalVotes > 0 && voteRes.winnerMapId === m.id;
                    const shortName = m.nameFa.split(' (')[0];
                    return (
                      <button
                        key={m.id}
                        type="button"
                        data-testid={`rematch-map-vote-${m.id}`}
                        className={`map-vote-chip mr-vote-card${voted ? ' voted' : ''}${leading ? ' leading' : ''}`}
                        onClick={() => onVoteMap(m.id)}
                      >
                        <span className="mv-name">{shortName}</span>
                        <span
                          className={`mv-count mr-vote-badge${count > 0 ? ' has-votes' : ''}`}
                          dir="ltr"
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mr-footer-box">
                <div className="mr-ready-counter" data-testid="rematch-ready-counter">
                  <b dir="ltr">{readyCount}</b> از <b dir="ltr">{activePlayers.length}</b> بازیکن
                  آماده بازی دوباره است
                </div>

                <div className="mr-actions">
                  <button
                    type="button"
                    data-testid="btn-rematch-ready"
                    className={`mr-btn mr-btn-rematch${iAmReady ? ' ready-confirmed' : ''}`}
                    onClick={() => onVoteRematch(!iAmReady)}
                  >
                    {iAmReady ? 'آماده‌اید (در انتظار بقیه...)' : 'بازی دوباره'}
                  </button>
                  <button
                    type="button"
                    data-testid="btn-match-exit"
                    className="mr-btn mr-btn-exit"
                    onClick={onExit}
                  >
                    خروج
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);
