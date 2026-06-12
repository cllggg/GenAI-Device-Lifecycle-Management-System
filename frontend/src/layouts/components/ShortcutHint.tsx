import React, { useState } from 'react';
import { Button, Tooltip } from 'antd';
import { Keyboard } from 'lucide-react';
import { ShortcutPanel } from '../../components/ShortcutPanel';

/**
 * 全局快捷键按钮 (顶栏右侧)
 * 真正的全局 ? 监听在 ShortcutPanel 内, 这里只负责 UI 入口
 */
export const ShortcutHint: React.FC = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tooltip title="快捷键 (按 ? 唤起)">
        <Button
          type="text"
          icon={<Keyboard size={16} aria-hidden="true" />}
          onClick={() => setOpen(true)}
          aria-label="打开快捷键面板"
        />
      </Tooltip>
      <ShortcutPanel open={open} onClose={() => setOpen(false)} />
    </>
  );
};
