/*
 * Copyright (c) 2014-2026 Bjoern Kimminich & the OWASP Juice Shop contributors.
 * SPDX-License-Identifier: MIT
 */

import path from 'node:path'
import { readdir, rm } from 'node:fs/promises'
import logger from '../logger'
import * as utils from '../utils'

const removeFiles = async (folder: string, filter: (filename: string) => boolean) => {
  try {
    const files = (await readdir(folder)).filter(filter)
    for (const filename of files) {
      await rm(path.join(folder, filename), { force: true, recursive: true })
    }
  } catch (err) {
    logger.warn(`Error listing files in /${folder} folder: ` + utils.getErrorMessage(err))
  }
}

const cleanupFtpFolder = async () => {
  await removeFiles('ftp', (filename) => filename.endsWith('.pdf'))
  await removeFiles('orders', (filename) => filename !== '.gitkeep')
}
export default cleanupFtpFolder
