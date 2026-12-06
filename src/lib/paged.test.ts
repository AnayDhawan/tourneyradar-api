import { describe, expect, it, vi } from 'vitest'
import { selectAllPages } from './paged'

describe('selectAllPages', () => {
  it('stops immediately on a short first page', async () => {
    const fetchPage = vi.fn(async (from: number, to: number) => {
      expect(from).toBe(0)
      expect(to).toBe(2)
      return { data: [{ id: 1 }, { id: 2 }], error: null }
    })

    const res = await selectAllPages(fetchPage, 3)
    expect(fetchPage).toHaveBeenCalledTimes(1)
    expect(res).toEqual({ data: [{ id: 1 }, { id: 2 }], error: null })
  })

  it('fetches a trailing empty page and terminates cleanly when total rows are an exact multiple of pageSize', async () => {
    const pages = [
      [{ id: 1 }, { id: 2 }],
      [{ id: 3 }, { id: 4 }],
      [],
    ]
    const fetchPage = vi.fn(async (from: number, to: number) => {
      const idx = from / 2
      expect(to - from + 1).toBe(2)
      return { data: pages[idx] ?? [], error: null }
    })

    const res = await selectAllPages(fetchPage, 2)
    expect(fetchPage).toHaveBeenCalledTimes(3)
    expect(fetchPage).toHaveBeenNthCalledWith(1, 0, 1)
    expect(fetchPage).toHaveBeenNthCalledWith(2, 2, 3)
    expect(fetchPage).toHaveBeenNthCalledWith(3, 4, 5)
    expect(res).toEqual({ data: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }], error: null })
  })

  it('stops on an error and returns the error alongside any previously fetched rows', async () => {
    const dbError = { message: 'connection reset' }
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ data: [{ id: 1 }, { id: 2 }], error: null })
      .mockResolvedValueOnce({ data: null, error: dbError })

    const res = await selectAllPages(fetchPage, 2)
    expect(fetchPage).toHaveBeenCalledTimes(2)
    expect(res).toEqual({ data: [{ id: 1 }, { id: 2 }], error: dbError })
  })

  it('treats null data without an error as an empty final page', async () => {
    const fetchPage = vi.fn().mockResolvedValueOnce({ data: null, error: null })

    const res = await selectAllPages(fetchPage, 2)
    expect(fetchPage).toHaveBeenCalledTimes(1)
    expect(res).toEqual({ data: [], error: null })
  })
})
