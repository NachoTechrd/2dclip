import { execFileSync } from 'node:child_process';
import { chmod, copyFile, mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);

export async function prepareMediaTools(portable = Boolean(process.env.VERCEL)) {
    const directory = portable ? await mkdtemp(join(tmpdir(), '2dclip-media-')) : null;
    const tools = { cleanup: async () => { if (directory) await rm(directory, { recursive:true, force:true }); } };
    try {
        for (const name of ['ffmpeg', 'ffprobe']) {
            let executable = name;
            if (directory) {
                const pkg = dirname(require.resolve(`@${name}-installer/linux-x64/package.json`));
                executable = join(directory, name);
                await copyFile(join(pkg, name), executable);
                await chmod(executable, 0o755);
            }
            execFileSync(executable, ['-version'], {stdio:'ignore', timeout:10000});
            tools[name] = executable;
        }
        return tools;
    } catch (error) {
        await tools.cleanup();
        throw error;
    }
}
