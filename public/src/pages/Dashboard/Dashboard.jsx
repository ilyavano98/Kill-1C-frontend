/**
 * Dashboard — главная страница с аналитикой.
 * Отображает KPI, графики, экономику услуг, предупреждения и последние визиты.
 * Использует useAnalytics для загрузки данных, useConfig для сохранения видимости блоков.
 */
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Row, Col, Card, Spinner, Button, Form, Table } from 'react-bootstrap';
import { getRecentAppointments, getClients, getServices } from '../../api/api';
import { formatDateTime } from '../../functions/Functions';
import { useNotification } from '../../components/NotificationProvider';
import { useConfig } from '../../hooks/useConfig';
import { useAnalytics } from '../../hooks/useAnalytics';
import ChartCard from '../../components/ChartCard';
import InteractiveChart from '../../components/InteractiveChart';
import { prepareBarChart, prepareLineChart, prepareDoughnut } from '../../utils/chartHelpers';
import { StatsGroup } from './StatsGroup';
import './Dashboard.css';

/** Вспомогательная функция для отображения статуса визиты */
const getStatusText = (status) => {
    const map = {
        pending: 'Ожидает',
        confirmed: 'Подтверждена',
        arrived: 'Приехал',
        in_wash: 'На мойке',
        completed: 'Завершена',
        cancelled: 'Отменена',
    };
    return map[status] || status || '—';
};

const Dashboard = () => {
    const { addNotification } = useNotification();
    const { config, setDraftValue, saveConfig } = useConfig();
    const [showAllCharts, setShowAllCharts] = useState(false);

    // Хук для загрузки аналитики с параметрами фильтрации (уже с debounce)
    const { data: analytics, loading: analyticsLoading, filters, updateFilters, reload } = useAnalytics();

    // Состояния для последних визитов и справочников
    const [recent, setRecent] = useState([]);
    const [clients, setClients] = useState([]);
    const [services, setServices] = useState([]);
    const [loadingRecent, setLoadingRecent] = useState(true);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 5;

    // Загрузка последних визитов, клиентов и услуг (один раз при монтировании)
    useEffect(() => {
        const loadAux = async () => {
            try {
                const [recentRes, clientsRes, servicesRes] = await Promise.all([
                    getRecentAppointments(),
                    getClients(),
                    getServices(),
                ]);
                setRecent(Array.isArray(recentRes) ? recentRes : recentRes?.data || []);
                setClients(Array.isArray(clientsRes) ? clientsRes : clientsRes?.data || []);
                setServices(Array.isArray(servicesRes) ? servicesRes : servicesRes?.data || []);
            } catch (e) {
                console.error('AUX LOAD ERROR:', e);
                addNotification('Ошибка загрузки справочников', 'danger');
            } finally {
                setLoadingRecent(false);
            }
        };
        loadAux();
    }, [addNotification]);

    // Функции для получения имени клиента и услуги по ID (мемоизированы)
    const getClientName = useCallback((id) => clients.find((c) => c.id === id)?.name || id || '—', [clients]);
    const getServiceName = useCallback((id) => services.find((s) => s.id === id)?.name || id || '—', [services]);

    // Пагинация (мемоизированы вычисления)
    const totalPages = useMemo(() => Math.ceil(recent.length / itemsPerPage), [recent]);
    const startIndex = useMemo(() => (currentPage - 1) * itemsPerPage, [currentPage]);
    const currentRecent = useMemo(() => recent.slice(startIndex, startIndex + itemsPerPage), [recent, startIndex]);

    // Мемоизация навигации по страницам
    const goToPrevPage = useCallback(() => setCurrentPage((p) => Math.max(1, p - 1)), []);
    const goToNextPage = useCallback(() => setCurrentPage((p) => Math.min(totalPages, p + 1)), [totalPages]);
    const goToPage = useCallback((page) => {
        let p = Number(page);
        if (isNaN(p)) p = 1;
        setCurrentPage(Math.min(Math.max(1, p), totalPages));
    }, [totalPages]);

    // Извлечение данных из аналитики (мемоизировано)
    const summary = useMemo(() => analytics?.summary || {}, [analytics]);
    const comparison = useMemo(() => analytics?.comparison || {}, [analytics]);
    const dashboardVisibility = useMemo(() => config?.preferences?.dashboard?.visibility || {}, [config]);

    // Группы статистических карточек (мемоизированы)
    const statsGroups = useMemo(() => [
        {
            id: 'revenue',
            title: 'Финансы',
            visible: dashboardVisibility.revenue !== false,
            stats: [
                { label: 'Выручка', value: `${summary.revenue?.toFixed(2) || 0} ₽`, change: comparison.revenuePercent },
                { label: 'Прибыль', value: `${summary.profit?.toFixed(2) || 0} ₽`, change: comparison.profitPercent },
                { label: 'Средний чек', value: `${summary.averageCheck?.toFixed(2) || 0} ₽`, change: comparison.averageCheckPercent },
                { label: 'Материалы', value: `${summary.materialCost?.toFixed(2) || 0} ₽` },
                { label: 'Оплата сотрудникам', value: `${summary.employeePay?.toFixed(2) || 0} ₽` },
                { label: 'Прочие затраты', value: `${summary.otherVariableCost?.toFixed(2) || 0} ₽` },
            ],
        },
        {
            id: 'visits',
            title: 'Посещения и клиенты',
            visible: dashboardVisibility.visits !== false,
            stats: [
                { label: 'Посещения', value: summary.actualVisits || 0, change: comparison.visitsPercent },
                { label: 'Визитов', value: summary.appointments || 0 },
                { label: 'Отмены', value: summary.cancellations || 0, change: summary.cancellationRatePercent },
                { label: 'Неявки', value: summary.noShows || 0, change: summary.noShowRatePercent },
                { label: 'Повторные', value: summary.repeatVisits || 0 },
                { label: 'Новые клиенты', value: summary.newClients || 0 },
                // Дополнительные KPI из документации
                { label: 'Возвращающиеся клиенты', value: summary.returningClients || 0 },
                { label: 'Средняя фактическая длительность, мин', value: summary.averageActualDurationMinutes?.toFixed(1) || 0 },
                { label: 'Отклонение длительности, мин', value: summary.averageDurationDeviationMinutes?.toFixed(1) || 0 },
            ],
        },
    ], [summary, comparison, dashboardVisibility]);

    // Функция переключения видимости блока (мемоизирована)
    const toggleBlock = useCallback((groupId, visible) => {
        const newVisibility = { ...dashboardVisibility, [groupId]: visible };
        setDraftValue('preferences.dashboard.visibility', newVisibility);
        saveConfig();
    }, [dashboardVisibility, setDraftValue, saveConfig]);

    // Переключение показа всех графиков
    const toggleCharts = useCallback(() => setShowAllCharts((prev) => !prev), []);

    // Если данные загружаются – показываем спиннер
    if (analyticsLoading || loadingRecent) {
        return (
            <div className="text-center my-5">
                <Spinner animation="border" variant="primary" />
                <p className="mt-2">Загрузка данных...</p>
            </div>
        );
    }

    return (
        <>
            {/* Панель фильтров – изменяет параметры запроса аналитики */}
            <Card className="p-3 mb-4">
                <Row className="align-items-end">
                    <Col md={3} sm={6} className="mb-2">
                        <Form.Label>Дата от</Form.Label>
                        <Form.Control
                            type="date"
                            value={filters.from}
                            onChange={(e) => updateFilters({ from: e.target.value })}
                        />
                    </Col>
                    <Col md={3} sm={6} className="mb-2">
                        <Form.Label>Дата до</Form.Label>
                        <Form.Control
                            type="date"
                            value={filters.to}
                            onChange={(e) => updateFilters({ to: e.target.value })}
                        />
                    </Col>
                    <Col md={3} sm={6} className="mb-2">
                        <Form.Label>Организация (ID)</Form.Label>
                        <Form.Control
                            type="number"
                            placeholder="Оставьте пустым"
                            value={filters.carWashId}
                            onChange={(e) => updateFilters({ carWashId: e.target.value })}
                        />
                    </Col>
                    <Col md={3} sm={6} className="mb-2">
                        <Form.Label>Горизонт годности (дни)</Form.Label>
                        <Form.Control
                            type="number"
                            value={filters.expiryDays}
                            onChange={(e) => updateFilters({ expiryDays: e.target.value })}
                            min={0}
                            max={3650}
                        />
                    </Col>
                </Row>
                <Row className="mt-2">
                    <Col>
                        <Button variant="primary" onClick={reload}>Обновить аналитику</Button>
                    </Col>
                </Row>
            </Card>

            {/* Предупреждения о низком остатке и истекающих партиях */}
            {analytics?.lowStock?.length > 0 && (
                <Row className="mb-4">
                    <Col>
                        <Card className="p-3">
                            <h5 className="text-warning">⚠️ Низкий остаток товаров</h5>
                            <ul className="mb-0">
                                {analytics.lowStock.map((item, idx) => (
                                    <li key={idx}>
                                        {item.name} (арт. {item.sku}) – доступно: {item.available}, мин. остаток: {item.minimumStock}
                                    </li>
                                ))}
                            </ul>
                        </Card>
                    </Col>
                </Row>
            )}

            {analytics?.expiringStock?.length > 0 && (
                <Row className="mb-4">
                    <Col>
                        <Card className="p-3">
                            <h5 className="text-danger">⏳ Истекающие партии</h5>
                            <ul className="mb-0">
                                {analytics.expiringStock.map((item, idx) => (
                                    <li key={idx}>
                                        {item.name} (партия {item.batchNumber}) – истекает:{' '}
                                        {new Date(item.expiresAt).toLocaleDateString('ru-RU')}, дней осталось: {item.daysLeft}
                                    </li>
                                ))}
                            </ul>
                        </Card>
                    </Col>
                </Row>
            )}

            {/* Статистические блоки с возможностью скрытия */}
            {statsGroups.map((group) => (
                <StatsGroup
                    key={group.id}
                    title={group.title}
                    stats={group.stats}
                    visible={group.visible}
                    onHide={() => toggleBlock(group.id, false)}
                />
            ))}

            {/* Таблица экономики услуг */}
            {analytics?.serviceEconomics?.length > 0 && (
                <Row className="mb-4">
                    <Col>
                        <Card className="p-3">
                            <h5 className="mb-3">Экономика услуг</h5>
                            <div className="table-responsive">
                                <Table striped bordered hover>
                                    <thead>
                                    <tr>
                                        <th>Услуга</th>
                                        <th>Выполнено</th>
                                        <th>Средняя цена</th>
                                        <th>Материалы</th>
                                        <th>Оплата сотруднику</th>
                                        <th>Прочие затраты</th>
                                        <th>Себестоимость</th>
                                        <th>Маржа</th>
                                        <th>Маржинальность, %</th>
                                        <th>Общая выручка</th>
                                        <th>Общая прибыль</th>
                                    </tr>
                                    </thead>
                                    <tbody>
                                    {analytics.serviceEconomics.map((item) => (
                                        <tr key={item.serviceId}>
                                            <td>{item.serviceName}</td>
                                            <td>{item.executions}</td>
                                            <td>{item.price?.toFixed(2)}</td>
                                            <td>{item.materials?.toFixed(2)}</td>
                                            <td>{item.employeePay?.toFixed(2)}</td>
                                            <td>{item.otherVariableCosts?.toFixed(2)}</td>
                                            <td>{item.cost?.toFixed(2)}</td>
                                            <td>{item.marginalProfit?.toFixed(2)}</td>
                                            <td>{item.marginPercent?.toFixed(2)}</td>
                                            <td>{item.totalRevenue?.toFixed(2)}</td>
                                            <td>{item.totalProfit?.toFixed(2)}</td>
                                        </tr>
                                    ))}
                                    </tbody>
                                </Table>
                            </div>
                        </Card>
                    </Col>
                </Row>
            )}

            {/* Группа графиков */}
            <div className="charts-group mb-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5 className="mb-0">📊 Графики</h5>
                    <Button size="sm" variant="outline-secondary" onClick={() => toggleBlock('charts', !dashboardVisibility.charts)}>
                        ✕
                    </Button>
                </div>
                {dashboardVisibility.charts !== false ? (
                    <>
                        {/* Первые два графика всегда видны */}
                        <div className="charts-grid">
                            <Row>
                                <Col lg={6}>
                                    <ChartCard
                                        title="Загрузка ресурсов (%)"
                                        data={prepareBarChart(analytics?.boxUtilization, 'Загрузка ресурсов, %', '#3b82f6')}
                                        type="bar"
                                        yAxisLabel="Загрузка, %"
                                    />
                                </Col>
                                <Col lg={6}>
                                    <ChartCard
                                        title="Загрузка сотрудников (%)"
                                        data={prepareBarChart(analytics?.employeeUtilization, 'Загрузка сотрудников, %', '#10b981')}
                                        type="bar"
                                        yAxisLabel="Загрузка, %"
                                    />
                                </Col>
                            </Row>
                        </div>

                        {/* Остальные графики под шторкой */}
                        <div className="charts-rest-wrapper">
                            <div className={`charts-rest-content ${showAllCharts ? 'expanded' : 'collapsed'}`}>
                                <Row className="mt-3">
                                    <Col lg={6}>
                                        <ChartCard
                                            title="Выручка по организациям"
                                            data={prepareBarChart(analytics?.revenueByCarWash, 'Выручка, ₽', '#f59e0b', 'name', 'revenue')}
                                            type="bar"
                                            yAxisLabel="Выручка, ₽"
                                        />
                                    </Col>
                                    <Col lg={6}>
                                        <ChartCard
                                            title="Выручка по услугам"
                                            data={prepareBarChart(analytics?.revenueByService, 'Выручка, ₽', '#8b5cf6', 'name', 'revenue')}
                                            type="bar"
                                            yAxisLabel="Выручка, ₽"
                                        />
                                    </Col>
                                </Row>
                                <Row className="mt-3">
                                    <Col lg={6}>
                                        <ChartCard
                                            title="Прогноз загрузки (мин)"
                                            data={prepareLineChart(analytics?.loadForecast, 'date', 'expectedOccupiedMinutes')}
                                            type="line"
                                            yAxisLabel="Минуты"
                                        />
                                    </Col>
                                    <Col lg={6}>
                                        <ChartCard
                                            title="Доля выручки по услугам"
                                            data={prepareDoughnut(analytics?.revenueByService, 'name', 'revenue')}
                                            type="doughnut"
                                        />
                                    </Col>
                                </Row>
                            </div>
                            <div className="charts-toggle" onClick={toggleCharts}>
                                <span className="charts-toggle-label">{showAllCharts ? 'Свернуть' : 'Развернуть все'}</span>
                                <span className="charts-toggle-icon">{showAllCharts ? '▲' : '▼'}</span>
                            </div>
                        </div>
                    </>
                ) : (
                    <Card className="p-3 text-center">
                        <p className="text-muted">Графики скрыты</p>
                        <Button variant="outline-primary" onClick={() => toggleBlock('charts', true)}>
                            Показать графики
                        </Button>
                    </Card>
                )}
            </div>

            {/* Интерактивный конструктор графиков */}
            <Row className="mt-4">
                <Col>
                    <InteractiveChart data={analytics} />
                </Col>
            </Row>
        </>
    );
};

export default Dashboard;