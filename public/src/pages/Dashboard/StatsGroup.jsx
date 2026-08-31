import React, { useState } from 'react';
import { Row, Col, Card, Button } from 'react-bootstrap';

export const StatsGroup = ({ title, stats, visible, onHide }) => {
    const [showAll, setShowAll] = useState(false);
    const firstRow = stats.slice(0, 4);
    const rest = stats.slice(4);

    if (!visible) return null;

    return (
        <div className="stats-group">
            <div className="d-flex justify-content-between align-items-center mb-2">
                <h6 className="text-muted mb-0">{title}</h6>
                <Button size="sm" variant="outline-secondary" onClick={onHide} title="Скрыть блок">
                    ✕
                </Button>
            </div>

            <Row className="dashboard-stats mb-2">
                {firstRow.map((stat, idx) => (
                    <Col md={3} sm={6} xs={6} key={idx} className="mb-2">
                        <Card className="stat-card">
                            <Card.Body>
                                <h6 className="stat-label">{stat.label}</h6>
                                <h3 className="stat-value">{stat.value}</h3>
                                {stat.change !== undefined && stat.change !== null && (
                                    <small className={stat.change >= 0 ? 'text-success' : 'text-danger'}>
                                        {stat.change >= 0 ? '↑' : '↓'} {Math.abs(stat.change).toFixed(2)}%
                                    </small>
                                )}
                            </Card.Body>
                        </Card>
                    </Col>
                ))}
            </Row>

            {rest.length > 0 && (
                <div className="stats-rest-wrapper">
                    <div className={`stats-rest-content ${showAll ? 'expanded' : 'collapsed'}`}>
                        <Row>
                            {rest.map((stat, idx) => (
                                <Col md={3} sm={6} xs={6} key={idx} className="mb-2">
                                    <Card className="stat-card stat-card-small">
                                        <Card.Body>
                                            <h6 className="stat-label">{stat.label}</h6>
                                            <h4 className="stat-value">{stat.value}</h4>
                                            {stat.change !== undefined && stat.change !== null && (
                                                <small className={stat.change >= 0 ? 'text-success' : 'text-danger'}>
                                                    {stat.change >= 0 ? '↑' : '↓'} {Math.abs(stat.change).toFixed(2)}%
                                                </small>
                                            )}
                                        </Card.Body>
                                    </Card>
                                </Col>
                            ))}
                        </Row>
                    </div>
                    <div className="stats-toggle" onClick={() => setShowAll(!showAll)}>
                        <span className="stats-toggle-label">{showAll ? 'Свернуть' : 'Развернуть'}</span>
                        <span className="stats-toggle-icon">{showAll ? '▲' : '▼'}</span>
                    </div>
                </div>
            )}
        </div>
    );
};