import React, { useState } from 'react';
import { VariationNode } from '../types/chess';
import { INFORMANT_NAGS } from '../utils/lichessPgn';
import {
  ArrowUp,
  ChevronDown,
  ChevronRight,
  GitBranch,
  MessageSquare,
  Trash2,
} from 'lucide-react';

interface VariationTreePanelProps {
  root: VariationNode;
  activeNodeId: string;
  onSelectNode: (node: VariationNode) => void;
  onPromoteNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onSetNag?: (nodeId: string, nag: string) => void;
  onSetComment?: (nodeId: string, comment: string) => void;
}

export const VariationTreePanel: React.FC<VariationTreePanelProps> = ({
  root,
  activeNodeId,
  onSelectNode,
  onPromoteNode,
  onDeleteNode,
  onSetNag,
  onSetComment,
}) => {
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderBranch = (node: VariationNode, depth: number, isMainChild: boolean): React.ReactNode => {
    const moveNum = Math.ceil(node.ply / 2);
    const isWhite = node.ply % 2 === 1;
    const isActive = node.id === activeNodeId;
    const isCollapsed = !!collapsedIds[node.id];

    return (
      <div key={node.id} className={depth > 0 && !isMainChild ? 'ml-3 pl-2 border-l border-emerald-500/50 my-0.5' : 'inline'}>
        <div className="inline-flex items-center gap-0.5 mr-1 my-0.5 align-baseline">
          {node.children.length > 1 && (
            <button
              type="button"
              onClick={() => toggleCollapse(node.id)}
              title={isCollapsed ? 'Expand variation' : 'Collapse variation'}
              className="text-stone-400 hover:text-stone-700 dark:hover:text-zinc-200 p-0.5"
            >
              {isCollapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => onSelectNode(node)}
            className={`px-1.5 py-0.5 rounded font-mono text-xs transition-colors ${
              isActive
                ? 'bg-emerald-600 text-white font-semibold'
                : 'hover:bg-stone-200 dark:hover:bg-zinc-800 text-stone-800 dark:text-zinc-200'
            }`}
          >
            {isWhite ? `${moveNum}.` : !isMainChild ? `${moveNum}...` : ''}
            {node.san}
            {node.nag ? <span className="ml-0.5 font-sans font-bold">{node.nag}</span> : null}
          </button>
          {!isMainChild && depth > 0 && (
            <span className="inline-flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => onPromoteNode(node.id)}
                title="Promote variation to mainline"
                className="p-0.5 text-stone-400 hover:text-emerald-600"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteNode(node.id)}
                title="Delete from here"
                className="p-0.5 text-stone-400 hover:text-red-500"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </span>
          )}
          {isMainChild && (
            <button
              type="button"
              onClick={() => onDeleteNode(node.id)}
              title="Delete move and continuation"
              className="p-0.5 text-stone-300 dark:text-zinc-700 hover:text-red-500"
            >
              <Trash2 className="w-2.5 h-2.5" />
            </button>
          )}
        </div>
        {(node.comment || node.clk || typeof node.evalCp === 'number') && (
          <span className="text-[11px] font-sans text-stone-500 dark:text-zinc-400 italic mr-1.5">
            {node.clk ? `[${node.clk}] ` : ''}
            {typeof node.evalCp === 'number' ? `[${(node.evalCp / 100).toFixed(2)}] ` : ''}
            {node.comment}
          </span>
        )}
        {!isCollapsed && node.children.length > 0 && (
          <>
            {node.children.length > 1 && (
              <div className="my-1 space-y-1">
                {node.children.slice(1).map((alt) => (
                  <div
                    key={alt.id}
                    className="ml-3 pl-2 border-l border-emerald-500/50 bg-white dark:bg-zinc-900/60 rounded-r px-2 py-1 text-xs"
                  >
                    <div className="flex items-center justify-between text-[10px] font-sans text-emerald-700 dark:text-emerald-400 mb-0.5">
                      <span className="flex items-center gap-1 font-semibold">
                        <GitBranch className="w-3 h-3" />
                        Variation
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onPromoteNode(alt.id)}
                          className="hover:underline flex items-center gap-0.5"
                        >
                          <ArrowUp className="w-3 h-3" />
                          Promote
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteNode(alt.id)}
                          className="text-stone-400 hover:text-red-500"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                    {renderBranch(alt, depth + 1, true)}
                  </div>
                ))}
              </div>
            )}
            {renderBranch(node.children[0], depth, true)}
          </>
        )}
      </div>
    );
  };

  // Find active node to show Informant NAG palette & comment editor
  const findNode = (cur: VariationNode): VariationNode | null => {
    if (cur.id === activeNodeId) return cur;
    for (const c of cur.children) {
      const f = findNode(c);
      if (f) return f;
    }
    return null;
  };
  const activeNode = findNode(root);

  return (
    <div className="space-y-2.5">
      <div className="max-h-56 overflow-y-auto thin-scroll border border-stone-200 dark:border-zinc-800 rounded-lg p-2.5 bg-stone-50 dark:bg-zinc-950 text-xs leading-relaxed">
        {root.children.length === 0 ? (
          <p className="text-stone-400 dark:text-zinc-500 text-center py-3">
            No moves in variation tree yet. Play moves or import a PGN with nested ( ) lines.
          </p>
        ) : (
          <div>
            {root.children.slice(1).map((alt) => (
              <div key={alt.id} className="mb-1.5 pl-2 border-l border-emerald-500/50">
                {renderBranch(alt, 1, true)}
              </div>
            ))}
            {root.children[0] && renderBranch(root.children[0], 0, true)}
          </div>
        )}
      </div>

      {activeNode && activeNode.ply > 0 && (onSetNag || onSetComment) && (
        <div className="p-2.5 rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-mono font-semibold text-stone-700 dark:text-zinc-300">
              Selected: {Math.ceil(activeNode.ply / 2)}.{activeNode.ply % 2 === 0 ? '..' : ''}
              {activeNode.san}
            </span>
            {onSetComment && (
              <button
                type="button"
                onClick={() => {
                  if (editingCommentId === activeNode.id) {
                    setEditingCommentId(null);
                  } else {
                    setEditingCommentId(activeNode.id);
                    setCommentDraft(activeNode.comment || '');
                  }
                }}
                className="text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-medium"
              >
                <MessageSquare className="w-3 h-3" />
                {activeNode.comment ? 'Edit Comment' : 'Add Comment'}
              </button>
            )}
          </div>

          {onSetNag && (
            <div className="flex flex-wrap gap-1">
              {INFORMANT_NAGS.map((n) => (
                <button
                  key={n.code}
                  type="button"
                  title={`${n.label} ($${n.code})`}
                  onClick={() => onSetNag(activeNode.id, activeNode.nag === n.glyph ? '' : n.glyph)}
                  className={`px-1.5 py-0.5 rounded border font-mono text-[11px] ${
                    activeNode.nag === n.glyph
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {n.glyph}
                </button>
              ))}
            </div>
          )}

          {editingCommentId === activeNode.id && onSetComment && (
            <div className="flex gap-1.5">
              <input
                type="text"
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder="Annotation comment for this ply..."
                className="flex-1 px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  onSetComment(activeNode.id, commentDraft);
                  setEditingCommentId(null);
                }}
                className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold"
              >
                Save
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
