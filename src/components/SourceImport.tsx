'use client';

import { useState } from 'react';

export default function SourceImport({
  onImported,
}: {
  onImported?: () => void;
}) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const handleImport = async () => {
    if (!input.trim()) {
      setIsError(true);
      setMessage('请先粘贴 FongMi/TVBox 配置链接或 JSON');
      return;
    }
    setLoading(true);
    setMessage('');
    try {
      const res = await fetch('/api/admin/source_import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '导入失败');
      setIsError(false);
      setMessage(data.message);
      onImported?.();
    } catch (e: any) {
      setIsError(true);
      setMessage(e?.message || '导入失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='mb-6 rounded-lg border border-gray-200 p-4 dark:border-gray-700'>
      <h3 className='mb-2 text-base font-medium text-gray-900 dark:text-gray-100'>
        源转换导入
      </h3>
      <p className='mb-3 text-sm text-gray-500 dark:text-gray-400'>
        粘贴任意 FongMi/TVBox 配置链接或 JSON，自动提取 type≠3 的 http
        接口源并与现有源合并保存；爬虫源（type=3 / csp_）会跳过并提示数量。
      </p>
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder='https://example.com/config.json 或粘贴 JSON 内容'
        className='h-28 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-mono text-sm text-gray-900 focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100'
      />
      <div className='mt-3 flex items-center gap-3'>
        <button
          onClick={handleImport}
          disabled={loading}
          className='rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50'
        >
          {loading ? '导入中…' : '转换导入并保存'}
        </button>
        {message && (
          <span
            className={`text-sm ${isError ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}
          >
            {message}
          </span>
        )}
      </div>
    </div>
  );
}
