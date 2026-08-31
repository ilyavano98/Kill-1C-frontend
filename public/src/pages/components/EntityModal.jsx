import React, { useState } from 'react';
import { Modal, Button, Form, Row, Col } from 'react-bootstrap';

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
            // Для группы чекбоксов value приходит как массив
            newValue = value;
        }

        setForm({ ...form, [field.key]: newValue });
        if (errors[field.key]) {
            setErrors(prev => ({ ...prev, [field.key]: null }));
        }
    };

    const handleBlur = (field) => {
        // Здесь можно добавить валидацию при потере фокуса
    };

    const handleSave = () => {
        if (typeof onSave === 'function') {
            onSave(form);
        }
    };

    const renderField = (field) => {
        const value = form[field.key] ?? (field.fieldType === 'checkboxGroup' ? [] : '');
        const error = errors[field.key];
        const isInvalid = !!error;

        const commonProps = {
            className: 'mb-2',
            value: value,
            onChange: (e) => handleChange(e, field),
            onBlur: () => handleBlur(field),
            disabled: loading,
            isInvalid,
        };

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
                control = <Form.Control type="datetime-local" {...commonProps} placeholder={field.placeholder} />;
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
                    />
                );
                break;
            case 'checkboxGroup': {
                const options = field.options || [];
                const selectedValues = Array.isArray(value) ? value : [];
                return (
                    <Form.Group className="mb-2">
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
                                        handleChange({ target: { value: newValue } }, field);
                                    }}
                                    disabled={loading}
                                    isInvalid={isInvalid}
                                    style={{ marginRight: '0.5rem' }}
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
            default:
                control = <Form.Control type={field.fieldType || 'text'} {...commonProps} placeholder={field.placeholder} />;
                break;
        }

        if (field.fieldType === 'checkbox' || field.fieldType === 'checkboxGroup') {
            return (
                <Form.Group key={field.key} className="mb-2">
                    {control}
                </Form.Group>
            );
        }

        return (
            <Form.Group as={Row} key={field.key} className="mb-2 align-items-center">
                {field.label && (
                    <Form.Label column xs={4} sm={3} md={2} className="text-truncate" title={field.label}>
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
        <Modal show={show} onHide={onHide} size="xl" dialogClassName="entity-modal-wide">
            <Modal.Header closeButton>
                <Modal.Title>{title}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {fields.map((field) => renderField(field))}
            </Modal.Body>
            <Modal.Footer>
                <Button variant="secondary" onClick={onHide} disabled={loading}>
                    Отмена
                </Button>
                <Button onClick={handleSave} disabled={loading}>
                    {loading ? 'Сохранение...' : 'Сохранить'}
                </Button>
            </Modal.Footer>
        </Modal>
    );
};

export default EntityModal;