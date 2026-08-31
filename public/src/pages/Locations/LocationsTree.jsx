import React, { useState } from 'react';
import { Table, Button, Spinner } from 'react-bootstrap';

const LocationsTree = ({ data, loading, onAddChild, onEdit, onDelete, isMobile }) => {
    const [expanded, setExpanded] = useState({});

    const toggleExpand = (id) => {
        setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const renderRow = (item, level = 0) => {
        const hasChildren = item.children && item.children.length > 0;
        const isExpanded = expanded[item.id] || false;

        const getTypeText = (type) => {
            const map = {
                WAREHOUSE: 'Склад',
                STORE: 'Магазин',
                OFFICE: 'Офис',
                TRANSIT: 'Транзит',
                QUARANTINE: 'Карантин',
                WRITE_OFF: 'Зона списания',
                STORAGE_BIN: 'Ячейка',
            };
            return map[type] || type;
        };

        // Определяем, можно ли добавлять дочерние элементы (для складов и магазинов)
        const canAddChild = item.type === 'WAREHOUSE' || item.type === 'STORE' || item.type === 'OFFICE';

        return (
            <React.Fragment key={item.id}>
                <tr>
                    <td style={{ paddingLeft: level * 20 + 'px' }}>
                        {hasChildren && (
                            <span onClick={() => toggleExpand(item.id)} style={{ cursor: 'pointer', marginRight: 8 }}>
                {isExpanded ? '▼' : '▶'}
              </span>
                        )}
                        {!hasChildren && <span style={{ marginRight: 24 }}></span>}
                        <span>{item.name}</span>
                        {canAddChild && (
                            <Button
                                variant="link"
                                size="sm"
                                onClick={() => onAddChild(item.id, 'STORAGE_BIN')}
                                style={{
                                    padding: '0 4px',
                                    marginLeft: '8px',
                                    fontSize: '1.2rem',
                                    lineHeight: 1,
                                    color: 'var(--text-muted, #6c757d)',
                                    textDecoration: 'none',
                                    border: 'none',
                                    background: 'none',
                                    fontWeight: '300',
                                }}
                                title="Добавить место"
                            >
                                +
                            </Button>
                        )}
                    </td>
                    <td>{item.code}</td>
                    <td>{getTypeText(item.type)}</td>
                    <td>{item.address || '—'}</td>
                    <td>{item.active !== false ? 'Да' : 'Нет'}</td>
                    <td>
                        <Button size="sm" variant="outline-secondary" className="me-1" onClick={() => onEdit(item)}>
                            ✏️
                        </Button>
                        <Button size="sm" variant="outline-danger" onClick={() => onDelete(item.id)}>
                            🗑️
                        </Button>
                    </td>
                </tr>
                {hasChildren && isExpanded && (
                    <>
                        {item.children.map(child => renderRow(child, level + 1))}
                    </>
                )}
            </React.Fragment>
        );
    };

    if (loading) {
        return (
            <div className="text-center my-5">
                <Spinner animation="border" variant="primary" />
                <p className="mt-2">Загрузка...</p>
            </div>
        );
    }

    if (data.length === 0) {
        return <p className="text-muted">Нет складов</p>;
    }

    return (
        <div className="table-responsive">
            <Table striped bordered hover>
                <thead>
                <tr>
                    <th>Название</th>
                    <th>Код</th>
                    <th>Тип</th>
                    <th>Адрес</th>
                    <th>Активен</th>
                    <th>Действия</th>
                </tr>
                </thead>
                <tbody>
                {data.map(item => renderRow(item, 0))}
                </tbody>
            </Table>
        </div>
    );
};

export default LocationsTree;