/*
 * Copyright (c) 2014-2026 Bjoern Kimminich & the OWASP Juice Shop contributors.
 * SPDX-License-Identifier: MIT
 */

import { describe, it, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { challenges } from '../../data/datacache'
import { type Challenge } from '@juice-shop/data/types'
import { checkUploadSize, checkFileType, extractZipBuffer, handleYamlUpload } from '../../routes/fileUpload'

void describe('fileUpload', () => {
  let req: any
  let res: any
  let save: any

  beforeEach(() => {
    req = { file: { originalname: '' } }
    res = {}
    save = () => ({
      then () { }
    })
  })

  void describe('should not solve "uploadSizeChallenge" when file size is', () => {
    const sizes = [0, 1, 100, 1000, 10000, 99999, 100000]
    sizes.forEach(size => {
      void it(`${size} bytes`, () => {
        challenges.uploadSizeChallenge = { solved: false, save } as unknown as Challenge
        req.file.size = size

        checkUploadSize(req, res, () => {})

        assert.equal(challenges.uploadSizeChallenge.solved, false)
      })
    })
  })

  void it('should solve "uploadSizeChallenge" when file size exceeds 100000 bytes', () => {
    challenges.uploadSizeChallenge = { solved: false, save } as unknown as Challenge
    req.file.size = 100001

    checkUploadSize(req, res, () => {})

    assert.equal(challenges.uploadSizeChallenge.solved, true)
  })

  void it('should solve "uploadTypeChallenge" when file type is not PDF', () => {
    challenges.uploadTypeChallenge = { solved: false, save } as unknown as Challenge
    req.file.originalname = 'hack.exe'

    checkFileType(req, res, () => {})

    assert.equal(challenges.uploadTypeChallenge.solved, true)
  })

  void it('should not solve "uploadTypeChallenge" when file type is PDF', () => {
    challenges.uploadTypeChallenge = { solved: false, save } as unknown as Challenge
    req.file.originalname = 'hack.pdf'

    checkFileType(req, res, () => {})

    assert.equal(challenges.uploadTypeChallenge.solved, false)
  })
  void it('should not write zip entries outside of uploads/complaints/ but still solve "fileWriteChallenge"', async () => {
    challenges.fileWriteChallenge = { solved: false, save } as unknown as Challenge
    const legalFile = path.resolve('ftp/legal.md')
    const readIfPresent = () => { try { return fs.readFileSync(legalFile) } catch { return null } }
    const originalContent = readIfPresent()
    try {
      await extractZipBuffer(fs.readFileSync(path.resolve('test/files/arbitraryFileWrite.zip')))

      assert.deepEqual(readIfPresent(), originalContent)
      assert.equal(challenges.fileWriteChallenge.solved, true)
    } finally {
      if (originalContent != null) fs.writeFileSync(legalFile, originalContent)
      else fs.rmSync(legalFile, { force: true })
    }
  })

  void it('should solve "videoXssChallenge" from a zip targeting the promo subtitles without overwriting them', async () => {
    challenges.videoXssChallenge = { solved: false, save } as unknown as Challenge
    const subtitlesFile = path.resolve('frontend/dist/frontend/assets/public/videos/owasp_promo.vtt')
    const readIfPresent = () => { try { return fs.readFileSync(subtitlesFile) } catch { return null } }
    const originalContent = readIfPresent()
    try {
      await extractZipBuffer(fs.readFileSync(path.resolve('test/files/videoExploit.zip')))

      assert.deepEqual(readIfPresent(), originalContent)
      assert.equal(challenges.videoXssChallenge.solved, true)
    } finally {
      if (originalContent != null) fs.writeFileSync(subtitlesFile, originalContent)
      else fs.rmSync(subtitlesFile, { force: true })
    }
  })

  void it('should not execute JavaScript functions embedded in uploaded YAML', () => {
    challenges.deprecatedInterfaceChallenge = { solved: false, save } as unknown as Challenge
    req.file = {
      originalname: 'complaint.yml',
      buffer: Buffer.from('toJSON: !!js/function >\n  function () { return "RCE_MARKER" }\n')
    }
    res = { status: () => res }
    let error: Error | undefined

    handleYamlUpload(req, res, (err?: unknown) => { error = err as Error })

    assert.ok(error)
    assert.ok(!error.message.includes('RCE_MARKER'))
    assert.match(error.message, /unknown tag/)
  })
})
