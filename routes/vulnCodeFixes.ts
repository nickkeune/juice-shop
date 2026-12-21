import fs from 'node:fs'
import path from 'node:path'
import yaml from 'js-yaml'
import { type NextFunction, type Request, type Response } from 'express'

import * as accuracy from '../lib/accuracy'
import * as challengeUtils from '../lib/challengeUtils'
import { customizeTerraformContent } from '../lib/terraformCustomization'
import { getCodeChallenges } from '../lib/codingChallenges'
import { type ChallengeKey } from '@juice-shop/models/challenge'

const FixesDir = 'data/static/codefixes'

interface codeFix {
  fixes: string[]
  correct: number
}

type cache = Record<string, codeFix>

const CodeFixes: cache = {}

export const readFixes = (key: string) => {
  if (CodeFixes[key]) {
    return CodeFixes[key]
  }
  const files = fs.readdirSync(FixesDir)
  const fixes: string[] = []
  let correct: number = -1
  for (const file of files) {
    if (file.startsWith(`${key}_`)) {
      const content = fs.readFileSync(`${FixesDir}/${file}`).toString()
      const fix = file.endsWith('.tf') ? customizeTerraformContent(content) : content
      const metadata = file.split('_')
      const number = metadata[1]
      fixes.push(fix)
      if (metadata.length === 3) {
        correct = parseInt(number, 10)
        correct--
      }
    }
  }

  CodeFixes[key] = {
    fixes,
    correct
  }
  return CodeFixes[key]
}

interface FixesRequestParams {
  key: string
}

interface VerdictRequestBody {
  key: ChallengeKey
  selectedFix: number
}

const isCodingChallengeKey = async (key: unknown): Promise<boolean> => {
  return typeof key === 'string' && (await getCodeChallenges()).has(key)
}

export const serveCodeFixes = () => async (req: Request<FixesRequestParams, Record<string, unknown>, Record<string, unknown>>, res: Response, next: NextFunction) => {
  const key = req.params.key
  const fixData = await isCodingChallengeKey(key) ? readFixes(key) : null
  if (fixData == null || fixData.fixes.length === 0) {
    res.status(404).json({
      error: 'No fixes found for the snippet!'
    })
    return
  }
  res.status(200).json({
    fixes: fixData.fixes
  })
}

export const checkCorrectFix = () => async (req: Request<Record<string, unknown>, Record<string, unknown>, VerdictRequestBody>, res: Response, next: NextFunction) => {
  const key = req.body.key
  const selectedFix = req.body.selectedFix
  const fixData = await isCodingChallengeKey(key) ? readFixes(key) : null
  if (fixData == null || fixData.fixes.length === 0) {
    res.status(404).json({
      error: 'No fixes found for the snippet!'
    })
  } else {
    let explanation
    const infoFile = path.join(FixesDir, path.basename(key) + '.info.yml')
    if (fs.existsSync(infoFile)) {
      const codingChallengeInfos = yaml.safeLoad(fs.readFileSync(infoFile, 'utf8')) as { fixes?: Array<{ id: number, explanation?: string }> } | undefined
      const selectedFixInfo = codingChallengeInfos?.fixes?.find(({ id }: { id: number }) => id === selectedFix + 1)
      if (selectedFixInfo?.explanation) explanation = res.__(selectedFixInfo.explanation)
    }
    if (selectedFix === fixData.correct) {
      await challengeUtils.solveFixIt(key)
      res.status(200).json({
        verdict: true,
        explanation
      })
    } else {
      accuracy.storeFixItVerdict(key, false)
      res.status(200).json({
        verdict: false,
        explanation
      })
    }
  }
}
