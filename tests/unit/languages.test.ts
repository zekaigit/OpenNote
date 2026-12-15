import { describe, expect, it } from 'vitest'
import { detectLanguageId } from '../../src/shared/languages'

describe('detectLanguageId', () => {
  it('maps common extensions', () => {
    expect(detectLanguageId('main.cpp')).toBe('cpp')
    expect(detectLanguageId('engine.cc')).toBe('cpp')
    expect(detectLanguageId('lib.h')).toBe('cpp')
    expect(detectLanguageId('README.md')).toBe('markdown')
    expect(detectLanguageId('app.tsx')).toBe('typescript')
    expect(detectLanguageId('config.json')).toBe('json')
    expect(detectLanguageId('notes.txt')).toBe('plaintext')
    expect(detectLanguageId('build.log')).toBe('plaintext')
    expect(detectLanguageId('script.sh')).toBe('shell')
    expect(detectLanguageId('script.zsh')).toBe('shell')
    expect(detectLanguageId('main.py')).toBe('python')
    expect(detectLanguageId('config.yaml')).toBe('yaml')
  })

  it('handles filenames without an extension', () => {
    expect(detectLanguageId('Dockerfile')).toBe('plaintext')
    expect(detectLanguageId('Makefile')).toBe('plaintext')
    expect(detectLanguageId('.editorconfig')).toBe('properties')
    expect(detectLanguageId('.env.local')).toBe('properties')
  })

  it('handles full Windows paths', () => {
    expect(detectLanguageId('C:\\work\\project\\src\\main.c')).toBe('cpp')
    expect(detectLanguageId('/home/user/doc.md')).toBe('markdown')
  })

  it('falls back to plain text', () => {
    expect(detectLanguageId('file.unknown')).toBe('plaintext')
    expect(detectLanguageId('')).toBe('plaintext')
  })
})
