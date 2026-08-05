import React, { useState, useEffect, useRef } from 'react';
import { Container, Form, Row, Col, Button, Card, Image, Tabs, Tab, Alert, ListGroup } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { getWidgets, createWidget, updateWidget, deleteWidget, getServices } from '../api/api';

// Функция для безопасного получения массива полей
const getFields = (widget) => {
    return widget?.config?.fields && Array.isArray(widget.config.fields)
        ? widget.config.fields
        : [];
};

// Дефолтный виджет (без привязки к бизнесу)
const defaultWidget = {
    name: 'Виджет заявок',
    version: 1,
    config: {
        title: 'Записаться',
        buttonText: 'Отправить',
        successText: 'Спасибо! Мы свяжемся с вами.',
        errorText: 'Ошибка, попробуйте позже.',
        theme: {
            primaryColor: '#2563eb',
            buttonColor: '#2563eb',
            buttonTextColor: '#ffffff',
            backgroundColor: '#ffffff',
            borderRadius: '8px',
            backgroundImage: '',
        },
        // Поля соответствуют созданию записи (Appointment)
        fields: [
            { id: 'name', type: 'text', label: 'Имя', required: true, placeholder: 'Введите имя' },
            { id: 'phone', type: 'tel', label: 'Телефон', required: true, placeholder: '+7...' },
            { id: 'dateTime', type: 'datetime-local', label: 'Дата и время', required: true },
            { id: 'service', type: 'select', label: 'Услуга', required: true, options: [] },
            { id: 'comment', type: 'textarea', label: 'Комментарий', required: false, placeholder: 'Дополнительная информация' },
        ],
        display: {
            type: 'floatingButton',
            buttonLabel: '✉️',
        },
    },
};

export const WidgetEditor = () => {
    const [widgets, setWidgets] = useState([]);
    const [selectedWidgetId, setSelectedWidgetId] = useState(null);
    const [widget, setWidget] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);
    const [isHiding, setIsHiding] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const timerRef = useRef(null);
    const navigate = useNavigate();
    const MAIN_HOST = process.env.REACT_APP_MAIN_HOST;
    const PROTECTED_FIELDS = ['name', 'phone', 'service'];

    // Состояние для локального черновика (при создании нового)
    const [draftWidget, setDraftWidget] = useState(null);

    // Список услуг (загружается из бэкенда)
    const [services, setServices] = useState([]);

    // Загрузка услуг при монтировании
    useEffect(() => {
        const loadServices = async () => {
            try {
                const response = await getServices();
                const data = Array.isArray(response) ? response : response?.data || [];
                const serviceNames = data.map(s => s.name);
                setServices(serviceNames);
                // После загрузки услуг обновляем поле service в текущем виджете/черновике
                updateServiceOptions(serviceNames);
            } catch (err) {
                console.error('Error loading services:', err);
                setMessage({ variant: 'danger', text: 'Не удалось загрузить список услуг' });
            }
        };
        loadServices();
    }, []);

    // Функция обновления опций поля service в текущем виджете
    const updateServiceOptions = (serviceNames) => {
        const updateFields = (target) => {
            if (!target) return target;
            const fields = getFields(target);
            const updatedFields = fields.map(f => {
                if (f.id === 'service') {
                    return { ...f, options: serviceNames };
                }
                return f;
            });
            return {
                ...target,
                config: {
                    ...target.config,
                    fields: updatedFields,
                },
            };
        };
        // Обновляем widget (если есть)
        if (widget) {
            setWidget(prev => updateFields(prev));
        }
        // Обновляем draftWidget (если есть)
        if (draftWidget) {
            setDraftWidget(prev => updateFields(prev));
        }
    };

    useEffect(() => {
        loadWidgets();
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, []);

    useEffect(() => {
        if (message) {
            setIsHiding(false);
            if (timerRef.current) clearTimeout(timerRef.current);
            timerRef.current = setTimeout(() => {
                setIsHiding(true);
            }, 4000);
        }
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, [message]);

    const handleAlertClose = () => {
        if (timerRef.current) clearTimeout(timerRef.current);
        setMessage(null);
        setIsHiding(false);
    };

    const onTransitionEnd = () => {
        if (isHiding) {
            setMessage(null);
            setIsHiding(false);
        }
    };

    const loadWidgets = async () => {
        setLoading(true);
        try {
            const response = await getWidgets();
            const data = Array.isArray(response) ? response : response?.data || [];
            setWidgets(data);
            if (data.length > 0) {
                setSelectedWidgetId(data[0].id);
                setWidget(data[0]);
                setIsCreating(false);
                setDraftWidget(null);
                // Если услуги уже загружены, обновляем опции
                if (services.length > 0) {
                    updateServiceOptions(services);
                }
            } else {
                setWidget(null);
                setSelectedWidgetId(null);
                setIsCreating(true);
                const newDraft = { ...defaultWidget, id: 'draft_' + Date.now() };
                // Если услуги уже загружены, подставляем их
                if (services.length > 0) {
                    const fields = newDraft.config.fields.map(f => {
                        if (f.id === 'service') {
                            return { ...f, options: services };
                        }
                        return f;
                    });
                    newDraft.config.fields = fields;
                }
                setDraftWidget(newDraft);
            }
        } catch (err) {
            setMessage({ variant: 'danger', text: 'Ошибка загрузки виджетов' });
        } finally {
            setLoading(false);
        }
    };

    const handleSelectWidget = (id) => {
        const found = widgets.find(w => w.id === id);
        if (found) {
            setSelectedWidgetId(id);
            setWidget(found);
            setIsCreating(false);
            setDraftWidget(null);
        }
    };

    const handleCreateNew = () => {
        setIsCreating(true);
        const newDraft = { ...defaultWidget, id: 'draft_' + Date.now() };
        if (services.length > 0) {
            const fields = newDraft.config.fields.map(f => {
                if (f.id === 'service') {
                    return { ...f, options: services };
                }
                return f;
            });
            newDraft.config.fields = fields;
        }
        setDraftWidget(newDraft);
        setSelectedWidgetId(null);
        setWidget(null);
    };

    const handleCancelDraft = () => {
        setIsCreating(false);
        setDraftWidget(null);
        if (widgets.length > 0) {
            setSelectedWidgetId(widgets[0].id);
            setWidget(widgets[0]);
        } else {
            setWidget(null);
            setSelectedWidgetId(null);
        }
    };

    const handleChange = (path, value, target = 'widget') => {
        const setter = target === 'widget' ? setWidget : setDraftWidget;
        setter(prev => {
            if (!prev) return prev;
            const newObj = { ...prev };
            const keys = path.split('.');
            let current = newObj;
            for (let i = 0; i < keys.length - 1; i++) {
                if (!current[keys[i]]) current[keys[i]] = {};
                current = current[keys[i]];
            }
            current[keys[keys.length - 1]] = value;
            return newObj;
        });
    };

    const handleConfigChange = (path, value, target = 'widget') => {
        const setter = target === 'widget' ? setWidget : setDraftWidget;
        setter(prev => {
            if (!prev) return prev;
            const newObj = { ...prev };
            const keys = path.split('.');
            let current = newObj.config;
            for (let i = 1; i < keys.length - 1; i++) {
                if (!current[keys[i]]) current[keys[i]] = {};
                current = current[keys[i]];
            }
            current[keys[keys.length - 1]] = value;
            return newObj;
        });
    };

    const handleFieldChange = (index, key, value, target = 'widget') => {
        const setter = target === 'widget' ? setWidget : setDraftWidget;
        setter(prev => {
            if (!prev) return prev;
            const fields = getFields(prev);
            if (index >= fields.length) return prev;
            const field = fields[index];
            // Запрещаем изменение type и id для защищённых полей
            if (PROTECTED_FIELDS.includes(field.id)) {
                if (key === 'type' || key === 'id') return prev;
            }
            const newFields = [...fields];
            newFields[index] = { ...newFields[index], [key]: value };
            return {
                ...prev,
                config: {
                    ...prev.config,
                    fields: newFields,
                },
            };
        });
    };

    const addField = (target = 'widget') => {
        const newField = {
            id: `field_${Date.now()}`,
            type: 'text',
            label: 'Новое поле',
            required: false,
            placeholder: '',
        };
        const setter = target === 'widget' ? setWidget : setDraftWidget;
        setter(prev => {
            if (!prev) return prev;
            const currentFields = getFields(prev);
            return {
                ...prev,
                config: {
                    ...prev.config,
                    fields: [...currentFields, newField],
                },
            };
        });
    };

    const removeField = (index, target = 'widget') => {
        const setter = target === 'widget' ? setWidget : setDraftWidget;
        setter(prev => {
            if (!prev) return prev;
            const currentFields = getFields(prev);
            if (index >= currentFields.length) return prev;
            if (PROTECTED_FIELDS.includes(currentFields[index].id)) {
                setMessage({ variant: 'warning', text: 'Это поле обязательно и не может быть удалено' });
                return prev;
            }
            const newFields = currentFields.filter((_, i) => i !== index);
            return {
                ...prev,
                config: {
                    ...prev.config,
                    fields: newFields,
                },
            };
        });
    };

    const handleImageUpload = (e, target = 'widget') => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = () => {
            handleConfigChange('config.theme.backgroundImage', reader.result, target);
        };
        reader.readAsDataURL(file);
    };

    const saveWidget = async () => {
        if (isCreating && draftWidget) {
            setSaving(true);
            try {
                const payload = { ...draftWidget };
                delete payload.id;
                const response = await createWidget(payload);
                const created = response?.data || response;
                setMessage({ variant: 'success', text: 'Виджет создан' });
                await loadWidgets();
                setSelectedWidgetId(created.id);
                setWidget(created);
                setIsCreating(false);
                setDraftWidget(null);
            } catch (err) {
                setMessage({ variant: 'danger', text: 'Ошибка создания виджета' });
            } finally {
                setSaving(false);
            }
        } else if (widget) {
            setSaving(true);
            try {
                const updatedWidget = { ...widget, version: (widget.version || 0) + 1 };
                await updateWidget(widget.id, updatedWidget);
                setWidget(updatedWidget);
                setWidgets(prev => prev.map(w => w.id === updatedWidget.id ? updatedWidget : w));
                setMessage({ variant: 'success', text: 'Виджет сохранён' });
            } catch (err) {
                setMessage({ variant: 'danger', text: 'Ошибка сохранения' });
            } finally {
                setSaving(false);
            }
        }
    };

    const deleteWidgetHandler = async (id) => {
        if (!window.confirm('Удалить виджет?')) return;
        try {
            await deleteWidget(id);
            setMessage({ variant: 'success', text: 'Виджет удалён' });
            await loadWidgets();
        } catch (err) {
            setMessage({ variant: 'danger', text: 'Ошибка удаления' });
        }
    };

    const currentWidget = isCreating ? draftWidget : widget;
    const currentFields = getFields(currentWidget);

    if (loading) return <Container className="py-4"><p>Загрузка...</p></Container>;

    return (
        <Container fluid className="py-4">
            {message && (
                <div className={`fixed-alert ${isHiding ? 'hiding' : ''}`} onTransitionEnd={onTransitionEnd}>
                    <Alert variant={message.variant} onClose={handleAlertClose} dismissible>
                        {message.text}
                    </Alert>
                </div>
            )}

            <Row>
                {/* Левая колонка – список виджетов */}
                <Col md={3}>
                    <h5>Виджеты</h5>
                    <ListGroup>
                        {widgets.map(w => (
                            <ListGroup.Item
                                key={w.id}
                                as="div" // <-- добавить, чтобы точно не был button
                                active={selectedWidgetId === w.id}
                                onClick={() => handleSelectWidget(w.id)}
                                className="d-flex justify-content-between align-items-center"
                            >
                                {w.name || 'Без названия'}
                                <Button
                                    variant="outline-danger"
                                    size="sm"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        deleteWidgetHandler(w.id);
                                    }}
                                >
                                    ✕
                                </Button>
                            </ListGroup.Item>
                        ))}
                        {widgets.length === 0 && !isCreating && (
                            <ListGroup.Item as="div">Нет виджетов</ListGroup.Item>
                        )}
                    </ListGroup>
                    <Button
                        variant="outline-primary"
                        className="mt-2 w-100"
                        onClick={handleCreateNew}
                        disabled={isCreating}
                    >
                        + Создать виджет
                    </Button>
                </Col>

                {/* Центральная колонка – редактор */}
                <Col md={6}>
                    <div className="d-flex justify-content-between align-items-center mb-3">
                        <h2>{isCreating ? 'Создание нового виджета' : 'Редактор виджета'}</h2>
                        {isCreating && (
                            <Button variant="secondary" onClick={handleCancelDraft}>
                                Отменить
                            </Button>
                        )}
                    </div>

                    {currentWidget ? (
                        <>
                            <Tabs defaultActiveKey="basic" className="mb-3">
                                <Tab eventKey="basic" title="Основные">
                                    <Form.Group className="mb-3">
                                        <Form.Label>Название виджета (для админа)</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={currentWidget.name || ''}
                                            onChange={e => handleChange('name', e.target.value, isCreating ? 'draft' : 'widget')}
                                        />
                                    </Form.Group>
                                    <Form.Group className="mb-3">
                                        <Form.Label>Заголовок формы</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={currentWidget.config?.title || ''}
                                            onChange={e => handleConfigChange('config.title', e.target.value, isCreating ? 'draft' : 'widget')}
                                        />
                                    </Form.Group>
                                    <Form.Group className="mb-3">
                                        <Form.Label>Текст кнопки</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={currentWidget.config?.buttonText || ''}
                                            onChange={e => handleConfigChange('config.buttonText', e.target.value, isCreating ? 'draft' : 'widget')}
                                        />
                                    </Form.Group>
                                    <Form.Group className="mb-3">
                                        <Form.Label>Текст успеха</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={currentWidget.config?.successText || ''}
                                            onChange={e => handleConfigChange('config.successText', e.target.value, isCreating ? 'draft' : 'widget')}
                                        />
                                    </Form.Group>
                                    <Form.Group className="mb-3">
                                        <Form.Label>Текст ошибки</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={currentWidget.config?.errorText || ''}
                                            onChange={e => handleConfigChange('config.errorText', e.target.value, isCreating ? 'draft' : 'widget')}
                                        />
                                    </Form.Group>
                                    <Form.Group className="mb-3">
                                        <Form.Label>Тип отображения</Form.Label>
                                        <Form.Select
                                            value={currentWidget.config?.display?.type || 'floatingButton'}
                                            onChange={e => handleConfigChange('config.display.type', e.target.value, isCreating ? 'draft' : 'widget')}
                                        >
                                            <option value="floatingButton">Плавающая кнопка</option>
                                            <option value="inline">Встроенная форма</option>
                                            <option value="modal">Модальное окно</option>
                                        </Form.Select>
                                    </Form.Group>
                                    <Form.Group className="mb-3">
                                        <Form.Label>Текст кнопки вызова (для floatingButton)</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={currentWidget.config?.display?.buttonLabel || ''}
                                            onChange={e => handleConfigChange('config.display.buttonLabel', e.target.value, isCreating ? 'draft' : 'widget')}
                                        />
                                    </Form.Group>
                                </Tab>

                                <Tab eventKey="fields" title="Поля формы">
                                    {currentFields.map((field, idx) => (
                                        <Card key={idx} className="mb-3 p-3">
                                            <Row>
                                                <Col md={4}>
                                                    <Form.Group>
                                                        <Form.Label>Метка</Form.Label>
                                                        <Form.Control
                                                            type="text"
                                                            value={field.label || ''}
                                                            onChange={e => handleFieldChange(idx, 'label', e.target.value, isCreating ? 'draft' : 'widget')}
                                                            disabled={PROTECTED_FIELDS.includes(field.id)}
                                                        />
                                                    </Form.Group>
                                                </Col>
                                                <Col md={3}>
                                                    <Form.Group>
                                                        <Form.Label>Тип</Form.Label>
                                                        <Form.Select
                                                            value={field.type || 'text'}
                                                            onChange={e => handleFieldChange(idx, 'type', e.target.value, isCreating ? 'draft' : 'widget')}
                                                            disabled={PROTECTED_FIELDS.includes(field.id)}
                                                        >
                                                            <option value="text">Текст</option>
                                                            <option value="tel">Телефон</option>
                                                            <option value="email">Email</option>
                                                            <option value="select">Выпадающий список</option>
                                                            <option value="textarea">Многострочный текст</option>
                                                        </Form.Select>
                                                    </Form.Group>
                                                </Col>
                                                <Col md={2}>
                                                    <Form.Group>
                                                        <Form.Label>Обязательное</Form.Label>
                                                        <Form.Check
                                                            type="checkbox"
                                                            checked={field.required || false}
                                                            onChange={e => handleFieldChange(idx, 'required', e.target.checked, isCreating ? 'draft' : 'widget')}
                                                            disabled={PROTECTED_FIELDS.includes(field.id)}
                                                        />
                                                    </Form.Group>
                                                </Col>
                                                <Col md={3} className="d-flex align-items-end justify-content-end">
                                                    {PROTECTED_FIELDS.includes(field.id) ? (
                                                        <span className="text-muted">Обязательно</span>
                                                    ) : (
                                                        <Button variant="danger" onClick={() => removeField(idx, isCreating ? 'draft' : 'widget')}>
                                                            Удалить
                                                        </Button>
                                                    )}
                                                </Col>
                                            </Row>
                                            <Row className="mt-2">
                                                <Col md={6}>
                                                    <Form.Group>
                                                        <Form.Label>Placeholder</Form.Label>
                                                        <Form.Control
                                                            type="text"
                                                            value={field.placeholder || ''}
                                                            onChange={e => handleFieldChange(idx, 'placeholder', e.target.value, isCreating ? 'draft' : 'widget')}
                                                            disabled={field.id === 'service'}
                                                        />
                                                    </Form.Group>
                                                </Col>
                                                {field.type === 'select' && (
                                                    <Col md={6}>
                                                        <Form.Group>
                                                            <Form.Label>Опции (через запятую)</Form.Label>
                                                            <Form.Control
                                                                type="text"
                                                                defaultValue={(field.options || []).join(', ')}
                                                                onBlur={(e) => {
                                                                    const raw = e.target.value;
                                                                    const filtered = raw.replace(/[^a-zA-Zа-яА-ЯёЁ0-9\s,]/g, '');
                                                                    const optionsArray = filtered.split(',').map(s => s.trim()).filter(Boolean);
                                                                    handleFieldChange(idx, 'options', optionsArray, isCreating ? 'draft' : 'widget');
                                                                }}
                                                                onKeyDown={(e) => {
                                                                    const key = e.key;
                                                                    if (!/^[a-zA-Zа-яА-ЯёЁ0-9\s,]$/.test(key) && key !== 'Backspace' && key !== 'Delete' && key !== 'ArrowLeft' && key !== 'ArrowRight') {
                                                                        e.preventDefault();
                                                                    }
                                                                }}
                                                                disabled={field.id === 'service'}
                                                            />
                                                            {field.id === 'service' && (
                                                                <Form.Text className="text-muted">
                                                                    Загружено из /api/services. Можно отредактировать вручную.
                                                                </Form.Text>
                                                            )}
                                                        </Form.Group>
                                                    </Col>
                                                )}
                                            </Row>
                                        </Card>
                                    ))}
                                    <Button variant="outline-primary" onClick={() => addField(isCreating ? 'draft' : 'widget')}>
                                        Добавить поле
                                    </Button>
                                </Tab>

                                <Tab eventKey="design" title="Дизайн">
                                    <Form.Group className="mb-3">
                                        <Form.Label>Основной цвет</Form.Label>
                                        <Form.Control
                                            type="color"
                                            value={currentWidget.config?.theme?.primaryColor || '#2563eb'}
                                            onChange={e => handleConfigChange('config.theme.primaryColor', e.target.value, isCreating ? 'draft' : 'widget')}
                                        />
                                    </Form.Group>
                                    <Form.Group className="mb-3">
                                        <Form.Label>Цвет кнопки</Form.Label>
                                        <Form.Control
                                            type="color"
                                            value={currentWidget.config?.theme?.buttonColor || '#2563eb'}
                                            onChange={e => handleConfigChange('config.theme.buttonColor', e.target.value, isCreating ? 'draft' : 'widget')}
                                        />
                                    </Form.Group>
                                    <Form.Group className="mb-3">
                                        <Form.Label>Цвет текста на кнопке</Form.Label>
                                        <Form.Control
                                            type="color"
                                            value={currentWidget.config?.theme?.buttonTextColor || '#ffffff'}
                                            onChange={e => handleConfigChange('config.theme.buttonTextColor', e.target.value, isCreating ? 'draft' : 'widget')}
                                        />
                                    </Form.Group>
                                    <Form.Group className="mb-3">
                                        <Form.Label>Цвет фона формы</Form.Label>
                                        <Form.Control
                                            type="color"
                                            value={currentWidget.config?.theme?.backgroundColor || '#ffffff'}
                                            onChange={e => handleConfigChange('config.theme.backgroundColor', e.target.value, isCreating ? 'draft' : 'widget')}
                                        />
                                    </Form.Group>
                                    <Form.Group className="mb-3">
                                        <Form.Label>Скругление углов (px)</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={currentWidget.config?.theme?.borderRadius || '8px'}
                                            onChange={e => handleConfigChange('config.theme.borderRadius', e.target.value, isCreating ? 'draft' : 'widget')}
                                        />
                                    </Form.Group>
                                    <Form.Group className="mb-3">
                                        <Form.Label>Фоновое изображение</Form.Label>
                                        <Form.Control type="file" accept="image/*" onChange={(e) => handleImageUpload(e, isCreating ? 'draft' : 'widget')} />
                                        {currentWidget.config?.theme?.backgroundImage && (
                                            <div className="mt-2">
                                                <Image src={currentWidget.config.theme.backgroundImage} thumbnail style={{ maxHeight: 200, maxWidth: '100%' }} />
                                                <Button variant="outline-danger" size="sm" className="mt-1" onClick={() => handleConfigChange('config.theme.backgroundImage', '', isCreating ? 'draft' : 'widget')}>
                                                    Удалить
                                                </Button>
                                            </div>
                                        )}
                                    </Form.Group>
                                </Tab>

                                {!isCreating && widget && (
                                    <Tab eventKey="embed" title="Код вставки">
                                        <Form.Group className="mb-3">
                                            <Form.Label>Скопируйте этот код и вставьте на свой сайт</Form.Label>
                                            <Form.Control
                                                as="textarea"
                                                rows={5}
                                                value={`<script src="${MAIN_HOST}/widget.js?id=${widget.id}&v=${widget.version || 1}"></script>`}
                                                readOnly
                                            />
                                        </Form.Group>
                                    </Tab>
                                )}
                            </Tabs>

                            <div className="d-flex gap-2 mt-3">
                                <Button variant="primary" onClick={saveWidget} disabled={saving}>
                                    {saving ? 'Сохранение...' : isCreating ? 'Создать виджет' : 'Сохранить виджет'}
                                </Button>
                                {!isCreating && widget && (
                                    <Button variant="outline-danger" onClick={() => deleteWidgetHandler(widget.id)}>Удалить виджет</Button>
                                )}
                            </div>
                        </>
                    ) : (
                        <p>Выберите виджет из списка или создайте новый.</p>
                    )}
                </Col>

                {/* Правая колонка – предпросмотр */}
                <Col md={3}>
                    <div className="border rounded p-3 bg-light sticky-top widget-preview" style={{ top: 20 }}>
                        <h5>Предпросмотр</h5>
                        {currentWidget ? (
                            <div
                                style={{
                                    backgroundColor: currentWidget.config?.theme?.backgroundColor || '#ffffff',
                                    borderRadius: currentWidget.config?.theme?.borderRadius || '8px',
                                    padding: '20px',
                                    backgroundImage: currentWidget.config?.theme?.backgroundImage ? `url(${currentWidget.config.theme.backgroundImage})` : 'none',
                                    backgroundSize: 'cover',
                                    backgroundPosition: 'center',
                                }}
                            >
                                <h4 style={{ color: currentWidget.config?.theme?.primaryColor || '#2563eb' }}>
                                    {currentWidget.config?.title || 'Заголовок'}
                                </h4>
                                <form>
                                    {currentFields.map((field, idx) => (
                                        <div key={idx} className="mb-2">
                                            <label>{field.label}</label>
                                            {field.type === 'select' ? (
                                                <select className="form-control">
                                                    <option>--</option>
                                                    {field.options.map(opt => <option key={opt}>{opt}</option>)}
                                                </select>
                                            ) : field.type === 'textarea' ? (
                                                <textarea className="form-control" placeholder={field.placeholder} />
                                            ) : field.type === 'datetime-local' ? (
                                                <input type="datetime-local" className="form-control" />
                                            ) : (
                                                <input type={field.type} className="form-control" placeholder={field.placeholder} />
                                            )}
                                        </div>
                                    ))}
                                    <button
                                        type="button"
                                        className="btn w-100"
                                        style={{
                                            backgroundColor: currentWidget.config?.theme?.buttonColor || '#2563eb',
                                            color: currentWidget.config?.theme?.buttonTextColor || '#ffffff',
                                            borderRadius: currentWidget.config?.theme?.borderRadius || '8px',
                                        }}
                                    >
                                        {currentWidget.config?.buttonText || 'Отправить'}
                                    </button>
                                </form>
                            </div>
                        ) : (
                            <p className="text-muted">Нет виджета для предпросмотра</p>
                        )}
                    </div>
                </Col>
            </Row>
        </Container>
    );
};

export default WidgetEditor;