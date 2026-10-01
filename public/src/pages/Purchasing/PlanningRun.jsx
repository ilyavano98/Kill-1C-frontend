import React, { useState } from 'react';
import { Button, Card, Row, Col, Spinner, Badge, Accordion, Alert } from 'react-bootstrap';
import { runPurchasingPlanning } from '../../api/api';
import { useNotification } from '../../components/NotificationProvider';
import './PlanningRun.css';

const PlanningRun = () => {
    const { addNotification } = useNotification();
    const [running, setRunning] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);

    const handleRun = async () => {
        if (!window.confirm('Запустить расчёт автоматического пополнения?')) return;
        setRunning(true);
        setError(null);
        setResult(null);
        try {
            const res = await runPurchasingPlanning();
            const data = res?.data || res;
            setResult(data);
            addNotification(
                `Расчёт завершён: создано ${data?.created ?? 0}, обновлено ${data?.updated ?? 0}`,
                'success'
            );
        } catch (e) {
            console.error('PLANNING ERROR:', e);
            const msg = e?.response?.data?.error || 'Ошибка запуска планирования';
            setError(msg);
            addNotification(msg, 'danger');
        } finally {
            setRunning(false);
        }
    };

    const hasRequisitions =
        Array.isArray(result?.requisitions) && result.requisitions.length > 0;

    return (
        <div className="planning-page">
            {/* Шапка */}
            <div className="planning-header">
                <div>
                    <h2 className="mb-1">Автоматическое планирование</h2>
                    <p className="text-muted mb-0">
                        Расчёт потребностей по всем активным политикам пополнения
                    </p>
                </div>
                <Button
                    variant="primary"
                    size="lg"
                    onClick={handleRun}
                    disabled={running}
                    className="planning-run-btn"
                >
                    {running ? (
                        <>
                            <Spinner animation="border" size="sm" className="me-2" />
                            Расчёт...
                        </>
                    ) : (
                        <>
                            <i className="bi bi-play-circle me-2"></i>
                            Запустить расчёт
                        </>
                    )}
                </Button>
            </div>

            {error && (
                <Alert variant="danger" className="mt-3">
                    <i className="bi bi-exclamation-triangle me-2"></i>
                    {error}
                </Alert>
            )}

            {/* Результаты */}
            {result && (
                <>
                    <Row className="g-3 mt-3">
                        <Col xs={6} md={3}>
                            <Card className="kpi-card kpi-evaluated">
                                <Card.Body>
                                    <div className="kpi-value">{result.evaluated ?? 0}</div>
                                    <div className="kpi-label">Просмотрено политик</div>
                                </Card.Body>
                            </Card>
                        </Col>
                        <Col xs={6} md={3}>
                            <Card className="kpi-card kpi-created">
                                <Card.Body>
                                    <div className="kpi-value">{result.created ?? 0}</div>
                                    <div className="kpi-label">Создано заявок</div>
                                </Card.Body>
                            </Card>
                        </Col>
                        <Col xs={6} md={3}>
                            <Card className="kpi-card kpi-updated">
                                <Card.Body>
                                    <div className="kpi-value">{result.updated ?? 0}</div>
                                    <div className="kpi-label">Обновлено</div>
                                </Card.Body>
                            </Card>
                        </Col>
                        <Col xs={6} md={3}>
                            <Card className="kpi-card kpi-skipped">
                                <Card.Body>
                                    <div className="kpi-value">{result.skipped ?? 0}</div>
                                    <div className="kpi-label">Пропущено</div>
                                </Card.Body>
                            </Card>
                        </Col>
                    </Row>

                    {hasRequisitions ? (
                        <div className="mt-4">
                            <h5 className="mb-3">
                                <i className="bi bi-file-earmark-text me-2"></i>
                                Заявки этого запуска ({result.requisitions.length})
                            </h5>
                            <Accordion>
                                {result.requisitions.map((req, idx) => (
                                    <Accordion.Item eventKey={String(idx)} key={req.id ?? idx}>
                                        <Accordion.Header>
                                            <div className="req-header">
                                                <div className="req-number">
                                                    <i className="bi bi-hash"></i>
                                                    {req.number}
                                                </div>
                                                <Badge bg="info">
                                                    {req.location || `Склад #${req.locationId}`}
                                                </Badge>
                                                <Badge bg="secondary">{req.source || 'AUTOMATIC'}</Badge>
                                                <Badge bg={req.status === 'DRAFT' ? 'warning' : 'success'}>
                                                    {req.status}
                                                </Badge>
                                                <span className="req-lines-count">
                          {req.lines?.length || 0} поз.
                        </span>
                                            </div>
                                        </Accordion.Header>
                                        <Accordion.Body>
                                            <div className="table-responsive">
                                                <table className="table table-sm req-table">
                                                    <thead>
                                                    <tr>
                                                        <th>Товар</th>
                                                        <th>Поставщик</th>
                                                        <th className="text-end">Требуется</th>
                                                        <th className="text-end">Доступно</th>
                                                        <th className="text-end">В заказах</th>
                                                        <th>Пояснение</th>
                                                    </tr>
                                                    </thead>
                                                    <tbody>
                                                    {req.lines?.map((line, i) => (
                                                        <tr key={line.id ?? i}>
                                                            <td>{line.item || `#${line.itemId}`}</td>
                                                            <td>
                                                                {line.supplierItemId
                                                                    ? `#${line.supplierItemId}`
                                                                    : '—'}
                                                            </td>
                                                            <td className="text-end fw-bold">
                                                                {line.requestedQuantity}
                                                            </td>
                                                            <td className="text-end text-muted">
                                                                {line.availableSnapshot ?? '—'}
                                                            </td>
                                                            <td className="text-end text-muted">
                                                                {line.expectedSnapshot ?? '—'}
                                                            </td>
                                                            <td className="text-muted small">
                                                                {line.calculationExplanation || '—'}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </Accordion.Body>
                                    </Accordion.Item>
                                ))}
                            </Accordion>
                        </div>
                    ) : (
                        <Card className="mt-4 text-center p-4 all-good-card">
                            <i
                                className="bi bi-check2-circle"
                                style={{ fontSize: '2.5rem', color: '#10b981' }}
                            ></i>
                            <h5 className="mt-2 mb-1">Всё в порядке</h5>
                            <p className="text-muted mb-0">
                                Потребности не выявлены — все остатки выше точки перезаказа
                            </p>
                        </Card>
                    )}
                </>
            )}

            {/* Пустое состояние */}
            {!result && !error && !running && (
                <Card className="mt-4 text-center p-5 empty-state">
                    <i
                        className="bi bi-graph-up-arrow"
                        style={{ fontSize: '3rem', color: '#9ca3af' }}
                    ></i>
                    <h5 className="mt-3 mb-2">Готовы запустить расчёт</h5>
                    <p
                        className="text-muted mb-0"
                        style={{ maxWidth: 520, margin: '0 auto' }}
                    >
                        Система проверит остатки по всем активным политикам пополнения и
                        создаст черновики заявок для товаров, требующих закупки
                    </p>
                </Card>
            )}
        </div>
    );
};

export default PlanningRun;