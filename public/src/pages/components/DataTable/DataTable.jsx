import React, { useState, useEffect, useMemo, memo, useCallback } from 'react';
import { Table, Button, Form } from 'react-bootstrap';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import './DataTable.css';

// --- Мемоизированный компонент строки ---
const TableRow = memo(({ item, columns, idField, onEdit, onDelete, onHistory, effectiveClickableKey, deleteIcon, deleteTitle }) => {
    const getDisplayValue = useCallback((item, col) => {
        if (col.getDisplayValue) return col.getDisplayValue(item);
        const raw = item[col.key];
        return col.format ? col.format(raw) : raw;
    }, []);

    return (
        <tr key={item[idField]}>
            {columns.map(col => {
                const displayValue = getDisplayValue(item, col) || '—';
                const isClickable = onEdit && effectiveClickableKey && col.key === effectiveClickableKey;
                return (
                    <td key={col.key}>
                        {isClickable ? (
                            <span
                                onClick={() => onEdit(item)}
                                style={{ cursor: 'pointer', color: 'var(--accent, #2563eb)' }}
                                title="Нажмите для редактирования"
                            >
                {displayValue}
              </span>
                        ) : (
                            displayValue
                        )}
                    </td>
                );
            })}
            {(onEdit || onDelete || onHistory) && (
                <td className="action-cell">
                    {onHistory && (
                        <Button
                            size="sm"
                            variant="outline-secondary"
                            onClick={() => onHistory(item)}
                            className="action-btn"
                            title="История изменений"
                        >
                            🕐
                        </Button>
                    )}
                    {onDelete && (
                        <Button
                            size="sm"
                            variant="danger"
                            onClick={() => onDelete(item[idField])}
                            className="action-btn"
                            title={deleteTitle}
                        >
                            {deleteIcon}
                        </Button>
                    )}
                </td>
            )}
        </tr>
    );
});

// --- Основной компонент DataTable ---
export const DataTable = ({
                              data = [],
                              columns = [],
                              idField = 'id',
                              itemsPerPage = 12,
                              addButton = null,
                              onEdit = null,
                              onDelete = null,
                              onHistory = null,
                              customFilters = {},
                              isMobile = false,
                              isEditing = false,
                              clickableColumnKey = null,
                              deleteIcon = '🗑️',
                              deleteTitle = 'Удалить',
                              hidePagination = false,
                          }) => {
    const [filterColumn, setFilterColumn] = useState('');
    const [filterValues, setFilterValues] = useState({});
    const [currentPage, setCurrentPage] = useState(1);
    const [sortConfig, setSortConfig] = useState([]);

    const isMobileDevice = useMediaQuery('(max-width: 768px)');
    const effectiveIsMobile = isMobile !== undefined ? isMobile : isMobileDevice;
    const effectiveItemsPerPage = effectiveIsMobile ? 6 : itemsPerPage;

    const effectiveClickableKey = useMemo(() => {
        return clickableColumnKey || (columns.length > 0 ? columns[0].key : null);
    }, [clickableColumnKey, columns]);

    // Мемоизируем базовые функции
    const getDisplayValue = useCallback((item, col) => {
        if (col.getDisplayValue) return col.getDisplayValue(item);
        const raw = item[col.key];
        return col.format ? col.format(raw) : raw;
    }, []);

    // Фильтрация и сортировка — вынесены в useMemo
    const processedData = useMemo(() => {
        let result = [...data];

        // Фильтрация
        result = result.filter(item => {
            for (const [key, value] of Object.entries(customFilters)) {
                if (value && value !== '' && item[key] !== value) return false;
            }
            if (!filterColumn) return true;
            const filterVal = filterValues[filterColumn];
            if (!filterVal || filterVal === '') return true;
            const col = columns.find(c => c.key === filterColumn);
            if (!col) return true;
            const displayValue = String(getDisplayValue(item, col)).toLowerCase();
            const search = String(filterVal).toLowerCase();

            if (col.filterType === 'date') {
                const { from, to } = filterVal;
                if (!from && !to) return true;
                const itemDate = new Date(item[filterColumn]);
                if (from && itemDate < new Date(from)) return false;
                if (to && itemDate > new Date(to)) return false;
                return true;
            }
            if (col.filterType === 'number') {
                const num = Number(item[filterColumn]);
                if (filterVal.min !== undefined && filterVal.min !== '' && num < Number(filterVal.min)) return false;
                if (filterVal.max !== undefined && filterVal.max !== '' && num > Number(filterVal.max)) return false;
                return true;
            }
            if (col.filterType === 'select') {
                return displayValue === search;
            }
            return displayValue.includes(search);
        });

        // Сортировка
        if (sortConfig.length > 0) {
            result.sort((a, b) => {
                for (const { key, direction } of sortConfig) {
                    const valA = a[key];
                    const valB = b[key];
                    if (valA == null && valB == null) return 0;
                    if (valA == null) return direction === 'asc' ? -1 : 1;
                    if (valB == null) return direction === 'asc' ? 1 : -1;
                    if (typeof valA === 'number' && typeof valB === 'number') {
                        return direction === 'asc' ? valA - valB : valB - valA;
                    }
                    const strA = String(valA).toLowerCase();
                    const strB = String(valB).toLowerCase();
                    if (strA < strB) return direction === 'asc' ? -1 : 1;
                    if (strA > strB) return direction === 'asc' ? 1 : -1;
                    return 0;
                }
                return 0;
            });
        }

        return result;
    }, [data, customFilters, filterColumn, filterValues, columns, sortConfig, getDisplayValue]);

    // Пагинация
    const totalPages = Math.ceil(processedData.length / effectiveItemsPerPage);
    const startIndex = (currentPage - 1) * effectiveItemsPerPage;
    const currentItems = useMemo(() => {
        return processedData.slice(startIndex, startIndex + effectiveItemsPerPage);
    }, [processedData, startIndex, effectiveItemsPerPage]);

    useEffect(() => {
        setCurrentPage(1);
    }, [filterColumn, filterValues, sortConfig]);

    const prevDataLength = React.useRef(data.length);
    useEffect(() => {
        if (prevDataLength.current !== data.length) {
            setCurrentPage(1);
            prevDataLength.current = data.length;
        }
    }, [data.length]);

    // Обработчики навигации (мемоизированы)
    const goToPrevPage = useCallback(() => setCurrentPage(p => Math.max(1, p - 1)), []);
    const goToNextPage = useCallback(() => setCurrentPage(p => Math.min(totalPages, p + 1)), [totalPages]);
    const goToPage = useCallback((page) => {
        let p = Number(page);
        if (isNaN(p)) p = 1;
        setCurrentPage(Math.min(Math.max(1, p), totalPages));
    }, [totalPages]);

    const resetFilter = useCallback(() => {
        setFilterColumn('');
        setFilterValues({});
    }, []);

    const handleFilterChange = useCallback((value) => {
        setFilterValues(prev => ({ ...prev, [filterColumn]: value }));
    }, [filterColumn]);

    // Рендер фильтров
    const renderFilterInputs = useMemo(() => {
        if (!filterColumn) return null;
        const col = columns.find(c => c.key === filterColumn);
        if (!col) return null;
        const value = filterValues[filterColumn] || (col.filterType === 'date' ? { from: '', to: '' } :
            col.filterType === 'number' ? { min: '', max: '' } : '');

        switch (col.filterType) {
            case 'date':
                return (
                    <div className="d-flex gap-2">
                        <Form.Control type="datetime-local" placeholder="От" value={value.from || ''} onChange={e => handleFilterChange({ ...value, from: e.target.value })} />
                        <Form.Control type="datetime-local" placeholder="До" value={value.to || ''} onChange={e => handleFilterChange({ ...value, to: e.target.value })} />
                    </div>
                );
            case 'number':
                return (
                    <div className="d-flex gap-2">
                        <Form.Control type="number" placeholder="Цена от" value={value.min || ''} onChange={e => handleFilterChange({ ...value, min: e.target.value })} />
                        <Form.Control type="number" placeholder="Цена до" value={value.max || ''} onChange={e => handleFilterChange({ ...value, max: e.target.value })} />
                    </div>
                );
            case 'select':
                const options = col.filterOptions || [];
                return (
                    <Form.Select value={value || ''} onChange={e => handleFilterChange(e.target.value)}>
                        <option value="">Все</option>
                        {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </Form.Select>
                );
            default:
                return <Form.Control type="text" placeholder="Поиск..." value={value || ''} onChange={e => handleFilterChange(e.target.value)} />;
        }
    }, [filterColumn, filterValues, columns, handleFilterChange]);

    const filterableColumns = useMemo(() => columns.filter(col => col.filterType), [columns]);

    // Обработчик сортировки
    const handleSort = useCallback((key, e) => {
        if (isEditing) return;
        const ctrlPressed = e.ctrlKey || e.metaKey;

        if (ctrlPressed) {
            const existing = sortConfig.find(item => item.key === key);
            if (existing) {
                const newDirection = existing.direction === 'asc' ? 'desc' : null;
                if (newDirection) {
                    setSortConfig(prev => prev.map(item =>
                        item.key === key ? { ...item, direction: newDirection } : item
                    ));
                } else {
                    setSortConfig(prev => prev.filter(item => item.key !== key));
                }
            } else {
                setSortConfig(prev => [...prev, { key, direction: 'asc' }]);
            }
        } else {
            const existing = sortConfig.find(item => item.key === key);
            if (existing && sortConfig.length === 1) {
                setSortConfig([{ key, direction: existing.direction === 'asc' ? 'desc' : 'asc' }]);
            } else {
                setSortConfig([{ key, direction: 'asc' }]);
            }
        }
    }, [sortConfig, isEditing]);

    const getSortIndicator = useCallback((key) => {
        const entry = sortConfig.find(item => item.key === key);
        if (!entry) return null;
        return entry.direction === 'asc' ? ' ▲' : ' ▼';
    }, [sortConfig]);

    const renderHeader = useCallback((col) => {
        if (isEditing) return col.header || col.label;
        const indicator = getSortIndicator(col.key);
        return (
            <span style={{ cursor: 'pointer' }}>
        {col.label}
                {indicator && <span style={{ fontSize: '0.7rem', marginLeft: '4px' }}>{indicator}</span>}
      </span>
        );
    }, [isEditing, getSortIndicator]);

    return (
        <>
            <div className="d-flex flex-wrap align-items-end gap-3 mb-3">
                {addButton && <div>{addButton}</div>}
                {filterableColumns.length > 0 && (
                    <>
                        <div style={{ minWidth: '200px' }}>
                            <Form.Select value={filterColumn} onChange={e => setFilterColumn(e.target.value)}>
                                <option value="">Фильтровать по...</option>
                                {filterableColumns.map(col => <option key={col.key} value={col.key}>{col.label}</option>)}
                            </Form.Select>
                        </div>
                        {filterColumn && (
                            <div style={{ flex: 1, minWidth: '250px' }}>{renderFilterInputs}</div>
                        )}
                        {filterColumn && (
                            <Button variant="outline-secondary" onClick={resetFilter}>Сбросить фильтр</Button>
                        )}
                    </>
                )}
            </div>

            <Table striped bordered hover responsive>
                <thead>
                <tr>
                    {columns.map(col => (
                        <th
                            key={col.key}
                            onClick={(e) => handleSort(col.key, e)}
                            style={{ cursor: isEditing ? 'default' : 'pointer' }}
                        >
                            {renderHeader(col)}
                        </th>
                    ))}
                    {(onEdit || onDelete || onHistory) && <th className="action-header" />}
                </tr>
                </thead>
                <tbody>
                {currentItems.map(item => (
                    <TableRow
                        key={item[idField]}
                        item={item}
                        columns={columns}
                        idField={idField}
                        onEdit={onEdit}
                        onDelete={onDelete}
                        onHistory={onHistory}
                        effectiveClickableKey={effectiveClickableKey}
                        deleteIcon={deleteIcon}
                        deleteTitle={deleteTitle}
                    />
                ))}
                {currentItems.length === 0 && (
                    <tr>
                        <td colSpan={columns.length + (onEdit || onDelete || onHistory ? 1 : 0)} className="text-center">
                            Нет данных
                        </td>
                    </tr>
                )}
                </tbody>
            </Table>

            {!hidePagination && processedData.length > 0 && (
                <div className="pagination-wrapper">
                    <div className="pagination-info">
            <span className="pagination-range">
              {startIndex + 1}–{Math.min(startIndex + effectiveItemsPerPage, processedData.length)} из {processedData.length}
            </span>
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
        </>
    );
};

export default DataTable;