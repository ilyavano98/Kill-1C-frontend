import React, { useState } from 'react';

const CategoryTree = ({ categories, selectedId, onSelect }) => {
    // Строим дерево категорий (группируем по parentId)
    const buildTree = (parentId = null) => {
        return categories
            .filter(cat => cat.parentId === parentId)
            .map(cat => ({
                ...cat,
                children: buildTree(cat.id),
            }));
    };

    const tree = buildTree(null);

    // Компонент узла дерева
    const TreeNode = ({ node, level = 0 }) => {
        const [expanded, setExpanded] = useState(false);
        const hasChildren = node.children && node.children.length > 0;
        const isSelected = selectedId === node.id;

        const toggleExpand = () => {
            if (hasChildren) setExpanded(!expanded);
        };

        const handleSelect = () => {
            onSelect(node.id);
        };

        return (
            <div style={{ paddingLeft: level * 16 + 'px' }}>
                <div
                    className={`category-tree-item ${isSelected ? 'selected' : ''}`}
                    onClick={handleSelect}
                    style={{ cursor: 'pointer', padding: '4px 8px', display: 'flex', alignItems: 'center' }}
                >
                    {hasChildren && (
                        <span
                            onClick={(e) => { e.stopPropagation(); toggleExpand(); }}
                            style={{ marginRight: 6, cursor: 'pointer', width: 20 }}
                        >
              {expanded ? '▼' : '▶'}
            </span>
                    )}
                    <span>{node.name}</span>
                </div>
                {hasChildren && expanded && (
                    <div>
                        {node.children.map(child => (
                            <TreeNode key={child.id} node={child} level={level + 1} />
                        ))}
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="category-tree">
            <div
                className={`category-tree-item ${selectedId === null ? 'selected' : ''}`}
                onClick={() => onSelect(null)}
                style={{ cursor: 'pointer', padding: '4px 8px', fontWeight: 'bold' }}
            >
                Все категории
            </div>
            {tree.map(node => (
                <TreeNode key={node.id} node={node} />
            ))}
        </div>
    );
};

export default CategoryTree;