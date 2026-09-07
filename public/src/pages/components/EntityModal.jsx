import React, { useState } from 'react';
import { Modal, Button, Form, Row, Col } from 'react-bootstrap';

// Вспомогательная функция валидации отдельного поля
const validateField = (field, value) => {
    // Если поле необязательное и значение пустое – пропускаем
    if (field.required === false && (value === '' || value === null || value === undefined)) {
        return null;
    }

    // Обязательное поле и пустое значение
    if (field.required !== false && (value === '' || value === null || value === undefined)) {
        return field.errorMessage || 'Поле обязательно для заполнения';
    }

    // Валидация по типу
    switch (field.fieldType) {
        case 'email': {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(value)) {
                return 'Введите корректный email';
            }
            break;
        }
        case 'tel': {
            const clean = value.replace(/[\s()\-]/g, '');
            const phoneRegex = /^\+7\d{10}$/;
            if (!phoneRegex.test(clean)) {
                return 'Введите номер в формате +7XXXXXXXXXX (10 цифр)';
            }
            break;
        }
        case 'number': {
            const num = Number(value);
            if (isNaN(num)) {
                return 'Введите число';
            }
            if (field.min !== undefined && num < field.min) {
                return `Значение не может быть меньше ${field.min}`;
            }
            if (field.step !== undefined) {
                if (field.step === 1 && !Number.isInteger(num)) {
                    return 'Значение должно быть целым числом';
                }
            }
            break;
        }
        case 'datetime': {
            const date = new Date(value);
            if (isNaN(date.getTime())) {
                return 'Введите корректную дату и время';
            }
            let minDate;
            if (field.min) {
                minDate = new Date(field.min);
            } else {
                minDate = new Date();
                minDate.setFullYear(minDate.getFullYear() - 100);
            }
            if (date < minDate) {
                const minDateStr = minDate.toLocaleDateString('ru-RU', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                });
                return `Дата не может быть раньше ${minDateStr}`;
            }
            break;
        }
        default:
            break;
    }

    // Если поле имеет паттерн (для текстовых полей)
    if (field.pattern && typeof value === 'string') {
        const regex = new RegExp(field.pattern);
        if (!regex.test(value)) {
            return field.errorMessage || 'Неверный формат';
        }
    }

    return null;
};

// Функция для форматирования номера телефона в маску +7 (XXX) XXX-XX-XX
const formatPhone = (input) => {
    let cleaned = input.replace(/[^\d+]/g, '');
    if (!cleaned.startsWith('+7')) {
        if (cleaned.startsWith('7')) {
            cleaned = '+7' + cleaned.slice(1);
        } else if (cleaned.startsWith('+')) {
            // оставляем как есть
        } else {
            cleaned = '+7' + cleaned;
        }
    }
    let digits = cleaned.replace(/[^\d]/g, '');
    if (digits.startsWith('7')) {
        digits = digits.slice(0, 11);
    } else {
        digits = digits.slice(0, 11);
    }
    let formatted = '+7';
    if (digits.length > 1) {
        const d = digits.slice(1);
        if (d.length > 0) {
            formatted += ' (';
            formatted += d.slice(0, 3);
        }
        if (d.length > 3) {
            formatted += ') ';
            formatted += d.slice(3, 6);
        }
        if (d.length > 6) {
            formatted += '-';
            formatted += d.slice(6, 8);
        }
        if (d.length > 8) {
            formatted += '-';
            formatted += d.slice(8, 10);
        }
    }
    return formatted;
};

const EntityModal = ({
                         show,
                         onHide,
                         title,
                         fields,
                         form,
                         setForm,
                         onSave,
                         loading,
                     }) => {
    const [errors, setErrors] = useState({});

    const handleChange = (e, field) => {
        const { value, type, checked } = e.target;
        let newValue = value;

        if (type === 'checkbox' && field.fieldType !== 'checkboxGroup') {
            newValue = checked;
        } else if (type === 'select-multiple') {
            newValue = Array.from(e.target.selectedOptions, opt => opt.value);
        } else if (field.fieldType === 'number') {
            newValue = value === '' ? '' : Number(value);
        } else if (field.fieldType === 'checkboxGroup') {
            // Для группы чекбоксов value передаётся как массив выбранных значений
            // В этом случае мы обновляем массив выбранных значений
            // Поскольку событие приходит от отдельного чекбокса, мы обрабатываем отдельно
            // Этот случай обрабатывается внутри renderField для checkboxGroup
            // Здесь просто ничего не делаем, потому что изменения обрабатываются напрямую
            return;
        } else if (field.fieldType === 'tel') {
            const raw = value;
            const clean = raw.replace(/[^\d+]/g, '');
            let processed = clean;
            if (!processed.startsWith('+')) {
                if (processed.startsWith('7')) {
                    processed = '+7' + processed.slice(1);
                } else {
                    processed = '+7' + processed;
                }
            }
            let digits = processed.replace(/[^\d]/g, '');
            if (digits.startsWith('7')) {
                digits = digits.slice(0, 11);
            } else {
                digits = digits.slice(0, 11);
            }
            const formatted = formatPhone('+' + digits);
            newValue = formatted;
        }

        setForm({ ...form, [field.key]: newValue });
        // Сброс ошибки для этого поля
        if (errors[field.key]) {
            setErrors(prev => ({ ...prev, [field.key]: null }));
        }
    };

    // Валидация конкретного поля при потере фокуса
    const handleBlur = (field, value) => {
        const error = validateField(field, value);
        setErrors(prev => ({ ...prev, [field.key]: error }));
    };

    const handleSave = () => {
        // Валидация всех полей
        const newErrors = {};
        let hasError = false;

        fields.forEach(field => {
            const value = form[field.key] ?? '';
            const error = validateField(field, value);
            if (error) {
                newErrors[field.key] = error;
                hasError = true;
            }
        });

        if (hasError) {
            setErrors(newErrors);
            return;
        }
        if (typeof onSave === 'function') {
            onSave(form);
        }
    };

    const handleClose = () => {
        setErrors({});
        onHide();
    };

    const renderField = (field) => {
        const value = form[field.key] ?? '';
        const error = errors[field.key];
        const isInvalid = !!error;

        const commonProps = {
            className: 'mb-2',
            value: value,
            onChange: (e) => handleChange(e, field),
            onBlur: (e) => handleBlur(field, e.target.value),
            disabled: loading,
            isInvalid,
        };

        const numberProps = {};
        if (field.fieldType === 'number') {
            if (field.min !== undefined) numberProps.min = field.min;
            if (field.step !== undefined) numberProps.step = field.step;
        }

        let datetimeProps = {};
        if (field.fieldType === 'datetime') {
            if (field.min) {
                datetimeProps.min = field.min;
            } else {
                const hundredYearsAgo = new Date();
                hundredYearsAgo.setFullYear(hundredYearsAgo.getFullYear() - 100);
                datetimeProps.min = hundredYearsAgo.toISOString().slice(0, 16);
            }
        }

        let control;
        switch (field.fieldType) {
            case 'select':
                control = (
                    <Form.Select {...commonProps}>
                        <option value="">{field.placeholder || 'Выберите'}</option>
                        {field.options.map(opt => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                    </Form.Select>
                );
                break;
            case 'selectMultiple':
                control = (
                    <Form.Select {...commonProps} multiple>
                        {field.options.map(opt => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                    </Form.Select>
                );
                break;
            case 'textarea':
                control = <Form.Control as="textarea" {...commonProps} placeholder={field.placeholder} />;
                break;
            case 'datetime':
                control = <Form.Control type="datetime-local" {...commonProps} {...datetimeProps} placeholder={field.placeholder} />;
                break;
            case 'checkbox':
                control = (
                    <Form.Check
                        type="checkbox"
                        label={field.label}
                        checked={!!value}
                        onChange={(e) => handleChange(e, field)}
                        disabled={loading}
                        isInvalid={isInvalid}
                        onBlur={() => handleBlur(field, value)}
                    />
                );
                break;
            case 'checkboxGroup': {
                const options = field.options || [];
                const selectedValues = Array.isArray(value) ? value : [];
                return (
                    <Form.Group className="mb-2" key={field.key}>
                        {field.label && <Form.Label className="mb-1">{field.label}</Form.Label>}
                        <div className="d-flex flex-wrap gap-3">
                            {options.map(opt => (
                                <Form.Check
                                    key={opt.value}
                                    type="checkbox"
                                    label={opt.label}
                                    checked={selectedValues.includes(opt.value)}
                                    onChange={(e) => {
                                        const checked = e.target.checked;
                                        const newValue = checked
                                            ? [...selectedValues, opt.value]
                                            : selectedValues.filter(v => v !== opt.value);
                                        // Обновляем form напрямую
                                        setForm({ ...form, [field.key]: newValue });
                                        if (errors[field.key]) {
                                            setErrors(prev => ({ ...prev, [field.key]: null }));
                                        }
                                    }}
                                    disabled={loading}
                                    isInvalid={isInvalid}
                                />
                            ))}
                        </div>
                        {isInvalid && (
                            <Form.Control.Feedback type="invalid" style={{ display: 'block' }}>
                                {error}
                            </Form.Control.Feedback>
                        )}
                    </Form.Group>
                );
            }
            case 'email':
                control = <Form.Control type="email" {...commonProps} placeholder={field.placeholder || 'email@example.com'} pattern="[^@\s]+@[^@\s]+\.[^@\s]+" />;
                break;
            case 'tel': {
                control = (
                    <Form.Control
                        type="text"
                        {...commonProps}
                        placeholder={field.placeholder || '+7 (XXX) XXX-XX-XX'}
                    />
                );
                break;
            }
            default:
                control = <Form.Control type={field.fieldType || 'text'} {...commonProps} {...numberProps} placeholder={field.placeholder} />;
                break;
        }

        if (field.fieldType === 'checkbox' || field.fieldType === 'checkboxGroup') {
            return (
                <Form.Group key={field.key} className="mb-2">
                    {control}
                </Form.Group>
            );
        }

        // Для остальных полей – лейбл и поле в одной строке
        return (
            <Form.Group as={Row} key={field.key} className="mb-2 align-items-center">
                {field.label && (
                    <Form.Label column xs={4} sm={3} md={2} style={{ whiteSpace: 'normal', wordBreak: 'break-word' }}>
                        {field.label}
                    </Form.Label>
                )}
                <Col xs={field.label ? 8 : 12} sm={field.label ? 9 : 12} md={field.label ? 10 : 12}>
                    {control}
                    {isInvalid && (
                        <Form.Control.Feedback type="invalid" style={{ display: 'block' }}>
                            {error}
                        </Form.Control.Feedback>
                    )}
                </Col>
            </Form.Group>
        );
    };

    return (
        <Modal
            show={show}
            onHide={handleClose}
            size="lg"
            dialogClassName="entity-modal-wide"
            style={{ '--modal-width': '920px' }}
        >
            <Modal.Header closeButton>
                <Modal.Title>{title}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {fields.map((field) => renderField(field))}
            </Modal.Body>
            <Modal.Footer>
                <Button variant="secondary" onClick={handleClose} disabled={loading}>
                    Отмена
                </Button>
                <Button onClick={handleSave} disabled={loading}>
                    Сохранить
                </Button>
            </Modal.Footer>
        </Modal>
    );
};

export default EntityModal;