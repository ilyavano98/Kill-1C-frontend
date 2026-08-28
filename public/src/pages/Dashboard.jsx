import React, { useState, useEffect } from 'react';
import { Row, Col, Card, Spinner, Button, Form } from 'react-bootstrap';
import {
    getClients,
    getDashboardStats,
    getRecentAppointments,
    getServices
} from '../api/api';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    Title,
    Tooltip,
    Legend,
    Filler,
    ArcElement
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';

// Регистрация компонентов Chart.js
ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    Title,
    Tooltip,
    Legend,
    Filler,
    ArcElement
);

// Вспомогательные функции (без изменений)
const formatDateTime = (dateStr) => {
    if (!dateStr) return '—';
    let cleanDateStr = dateStr.split('+')[0].split('[')[0];
    const date = new Date(cleanDateStr);
    if (isNaN(date.getTime())) return dateStr;
    return date.toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
};

const getStatusText = (status) => {
    const map = {
        'pending': 'Ожидает',
        'confirmed': 'Подтверждена',
        'arrived': 'Приехал',
        'in_wash': 'На мойке',
        'completed': 'Завершена',
        'cancelled': 'Отменена'
    };
    return map[status] || status || '—';
};

const Dashboard = () => {
    const [stats, setStats] = useState({
        revenueToday: 0, revenueWeek: 0, revenueMonth: 0,
        completedToday: 0, activeWeek: 0,
        totalAppointments: 0, totalClients: 0, totalCars: 0
    });
    const [clients, setClients] = useState([]);
    const [services, setServices] = useState([]);
    const [recent, setRecent] = useState([]);
    const [loading, setLoading] = useState(true);
    const [period, setPeriod] = useState('monthly'); // monthly, quarterly, annually

    // Пагинация для таблицы последних записей
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 5;

    useEffect(() => { loadDashboard(); }, []);

    const loadDashboard = async () => {
        setLoading(true);
        try {
            const statsResponse = await getDashboardStats();
            const recentResponse = await getRecentAppointments();
            const clientsData = await getClients();
            const servicesData = await getServices();

            setStats(Array.isArray(statsResponse) ? statsResponse : statsResponse?.data || []);
            setRecent(Array.isArray(recentResponse) ? recentResponse : recentResponse?.data || []);
            setClients(Array.isArray(clientsData) ? clientsData : clientsData?.data || []);
            setServices(Array.isArray(servicesData) ? servicesData : servicesData?.data || []);
        } catch (e) {
            console.error("DASHBOARD ERROR:", e);
        } finally {
            setLoading(false);
        }
    };

    const getClientName = (id) => clients.find(c => c.id === id)?.name || id || '—';
    const getServiceName = (id) => services.find(s => s.id === id)?.name || id || '—';

    // Пагинация
    const totalPages = Math.ceil(recent.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const currentRecent = recent.slice(startIndex, startIndex + itemsPerPage);

    const goToPrevPage = () => setCurrentPage(p => Math.max(1, p - 1));
    const goToNextPage = () => setCurrentPage(p => Math.min(totalPages, p + 1));
    const goToPage = (page) => {
        let p = Number(page);
        if (isNaN(p)) p = 1;
        setCurrentPage(Math.min(Math.max(1, p), totalPages));
    };

    // Моковые данные для графиков (в реальности их надо получать с сервера)
    const monthlySalesData = {
        labels: ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'],
        datasets: [
            {
                label: 'Продажи',
                data: [120, 150, 180, 220, 270, 310, 280, 340, 290, 350, 400, 420],
                borderColor: '#3b82f6',
                backgroundColor: 'rgba(59,130,246,0.1)',
                fill: true,
                tension: 0.4,
            }
        ]
    };

    const quarterlySalesData = {
        labels: ['Q1', 'Q2', 'Q3', 'Q4'],
        datasets: [
            {
                label: 'Продажи',
                data: [450, 800, 910, 1170],
                borderColor: '#3b82f6',
                backgroundColor: 'rgba(59,130,246,0.1)',
                fill: true,
                tension: 0.4,
            }
        ]
    };

    const annuallySalesData = {
        labels: ['2022', '2023', '2024', '2025'],
        datasets: [
            {
                label: 'Продажи',
                data: [2800, 3300, 3780, 4120],
                borderColor: '#3b82f6',
                backgroundColor: 'rgba(59,130,246,0.1)',
                fill: true,
                tension: 0.4,
            }
        ]
    };

    const getChartData = () => {
        switch (period) {
            case 'quarterly':
                return quarterlySalesData;
            case 'annually':
                return annuallySalesData;
            default:
                return monthlySalesData;
        }
    };

    // Дополнительные мини-графики (мок)
    const miniChart1 = {
        labels: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
        datasets: [
            {
                label: 'Загрузка',
                data: [65, 72, 78, 82, 88, 92, 85],
                borderColor: '#10b981',
                backgroundColor: 'rgba(16,185,129,0.1)',
                fill: true,
                tension: 0.4,
            }
        ]
    };

    const miniChart2 = {
        labels: ['Нед1', 'Нед2', 'Нед3', 'Нед4'],
        datasets: [
            {
                label: 'Ошибки',
                data: [24, 18, 11, 5],
                borderColor: '#ef4444',
                backgroundColor: 'rgba(239,68,68,0.1)',
                fill: true,
                tension: 0.4,
            }
        ]
    };

    const miniChart3 = {
        labels: ['Янв', 'Фев', 'Мар', 'Апр'],
        datasets: [
            {
                label: 'Клиенты',
                data: [45, 52, 60, 68],
                borderColor: '#8b5cf6',
                backgroundColor: 'rgba(139,92,246,0.1)',
                fill: true,
                tension: 0.4,
            }
        ]
    };

    if (loading) {
        return (
            <div className="text-center my-5">
                <Spinner animation="border" variant="primary" />
                <p className="mt-2">Загрузка данных...</p>
            </div>
        );
    }

    return (
        <>
            {/* Верхняя строка с метриками */}
            <Row className="dashboard-stats mb-4">
                <Col md={3} sm={6} xs={6} className="mb-3">
                    <Card className="stat-card">
                        <Card.Body>
                            <h6 className="stat-label">Клиенты</h6>
                            <h3 className="stat-value">{stats.totalClients}</h3>
                            <small className="text-success">↑ 11.01%</small>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3} sm={6} xs={6} className="mb-3">
                    <Card className="stat-card">
                        <Card.Body>
                            <h6 className="stat-label">Заказы</h6>
                            <h3 className="stat-value">{stats.totalAppointments}</h3>
                            <small className="text-success">↑ 8.3%</small>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3} sm={6} xs={6} className="mb-3">
                    <Card className="stat-card">
                        <Card.Body>
                            <h6 className="stat-label">Выручка месяц</h6>
                            <h3 className="stat-value">{stats.revenueMonth} ₽</h3>
                            <small className="text-success">↑ 5.2%</small>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3} sm={6} xs={6} className="mb-3">
                    <Card className="stat-card">
                        <Card.Body>
                            <h6 className="stat-label">Активные заказы</h6>
                            <h3 className="stat-value">{stats.activeWeek}</h3>
                            <small className="text-muted">за неделю</small>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* График продаж с переключателем периода */}
            <Row className="mb-4">
                <Col lg={8}>
                    <Card className="p-3">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <h5 className="mb-0">Продажи</h5>
                            <div>
                                <Form.Select size="sm" value={period} onChange={e => setPeriod(e.target.value)} style={{ width: 'auto' }}>
                                    <option value="monthly">Месяц</option>
                                    <option value="quarterly">Квартал</option>
                                    <option value="annually">Год</option>
                                </Form.Select>
                            </div>
                        </div>
                        <div style={{ height: '250px' }}>
                            <Line
                                data={getChartData()}
                                options={{
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    plugins: { legend: { display: false } },
                                    scales: { y: { beginAtZero: true } }
                                }}
                            />
                        </div>
                    </Card>
                </Col>
                <Col lg={4}>
                    <Card className="p-3 h-100 d-flex flex-column justify-content-center">
                        <h6 className="text-muted">Статистика</h6>
                        <div className="d-flex justify-content-between mb-2">
                            <span>Клиенты</span>
                            <strong>{stats.totalClients}</strong>
                        </div>
                        <div className="d-flex justify-content-between mb-2">
                            <span>Заказы</span>
                            <strong>{stats.totalAppointments}</strong>
                        </div>
                        <div className="d-flex justify-content-between mb-2">
                            <span>Выручка</span>
                            <strong>{stats.revenueMonth} ₽</strong>
                        </div>
                        <div className="d-flex justify-content-between">
                            <span>Период</span>
                            <strong>Авг 2025</strong>
                        </div>
                    </Card>
                </Col>
            </Row>

            {/* Мини-графики */}
            <Row className="mb-4">
                <Col md={4} className="mb-3">
                    <Card className="p-3">
                        <h6 className="text-muted">Загрузка за неделю</h6>
                        <div style={{ height: '100px' }}>
                            <Line
                                data={miniChart1}
                                options={{
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    plugins: { legend: { display: false } },
                                    scales: { y: { beginAtZero: true, display: false }, x: { display: false } }
                                }}
                            />
                        </div>
                    </Card>
                </Col>
                <Col md={4} className="mb-3">
                    <Card className="p-3">
                        <h6 className="text-muted">Ошибки учёта</h6>
                        <div style={{ height: '100px' }}>
                            <Line
                                data={miniChart2}
                                options={{
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    plugins: { legend: { display: false } },
                                    scales: { y: { beginAtZero: true, display: false }, x: { display: false } }
                                }}
                            />
                        </div>
                    </Card>
                </Col>
                <Col md={4} className="mb-3">
                    <Card className="p-3">
                        <h6 className="text-muted">Новые клиенты</h6>
                        <div style={{ height: '100px' }}>
                            <Line
                                data={miniChart3}
                                options={{
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    plugins: { legend: { display: false } },
                                    scales: { y: { beginAtZero: true, display: false }, x: { display: false } }
                                }}
                            />
                        </div>
                    </Card>
                </Col>
            </Row>

            {/* Последние записи */}
            <div className="dashboard-recent">
                <h3 className="dashboard-recent-title">Последние записи</h3>
                <div className="dashboard-recent-table">
                    <table className="table table-sm">
                        <thead>
                        <tr>
                            <th>Время</th>
                            <th>Клиент</th>
                            <th>Услуга</th>
                            <th>Статус</th>
                            <th>Сумма</th>
                        </tr>
                        </thead>
                        <tbody>
                        {currentRecent.map(a => (
                            <tr key={a.id}>
                                <td>{formatDateTime(a.dateTime)}</td>
                                <td>{getClientName(a.clientId)}</td>
                                <td>{getServiceName(a.serviceId)}</td>
                                <td>
                                        <span className={`badge bg-${a.status === 'pending' ? 'secondary' : a.status === 'confirmed' ? 'primary' : a.status === 'arrived' ? 'warning' : a.status === 'in_wash' ? 'info' : a.status === 'completed' ? 'success' : 'danger'}`}>
                                            {getStatusText(a.status)}
                                        </span>
                                </td>
                                <td>{a.price || 0} ₽</td>
                            </tr>
                        ))}
                        {currentRecent.length === 0 && (
                            <tr><td colSpan="5" className="text-center">Нет данных</td></tr>
                        )}
                        </tbody>
                    </table>
                </div>

                {/* Пагинация */}
                {recent.length > itemsPerPage && (
                    <div className="pagination-wrapper">
                        <div className="pagination-info">
                            Показано {startIndex + 1}–{Math.min(startIndex + itemsPerPage, recent.length)} из {recent.length} записей
                        </div>
                        <div className="pagination-controls">
                            <Button
                                variant="outline-secondary"
                                size="sm"
                                onClick={goToPrevPage}
                                disabled={currentPage === 1}
                                className="pagination-btn"
                            >
                                <span className="d-none d-sm-inline">Назад</span>
                                <span className="d-inline d-sm-none">←</span>
                            </Button>
                            <span className="pagination-page">
                                Страница {currentPage} из {totalPages}
                            </span>
                            <Button
                                variant="outline-secondary"
                                size="sm"
                                onClick={goToNextPage}
                                disabled={currentPage === totalPages}
                                className="pagination-btn"
                            >
                                <span className="d-none d-sm-inline">Вперед</span>
                                <span className="d-inline d-sm-none">→</span>
                            </Button>
                            <Form.Control
                                type="number"
                                min={1}
                                max={totalPages}
                                value={currentPage}
                                onChange={e => goToPage(e.target.value)}
                                className="pagination-input"
                            />
                        </div>
                    </div>
                )}
            </div>
        </>
    );
};

export default Dashboard;