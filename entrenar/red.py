"""La red de Rescoldo: un autómata celular neuronal con genes.

Cada célula guarda 16 números (rojo, verde, azul, vida y 12 señales que se inventa la red). En cada paso mira solo a sus
8 vecinas (identidad, dos gradientes y un laplaciano por canal), lee el gen de su especie y decide cuánto cambiar.
"""
import torch
import torch.nn as nn
import torch.nn.functional as F

CANALES, OCULTAS, GENES = 16, 128, 8
_S = torch.tensor([[-1., 0, 1], [-2, 0, 2], [-1, 0, 1]]) / 8
_L = torch.tensor([[1., 2, 1], [2, -12, 2], [1, 2, 1]]) / 16
_I = torch.zeros(3, 3); _I[1, 1] = 1


class Celula(nn.Module):
    def __init__(self, canales=CANALES, ocultas=OCULTAS, genes=GENES):
        super().__init__()
        self.canales = canales
        self.register_buffer("filtros", torch.stack([_I, _S, _S.T, _L])[:, None].repeat(canales, 1, 1, 1))
        self.entrada = nn.Conv2d(canales * 4 + genes, ocultas, 1)
        self.salida = nn.Conv2d(ocultas, canales, 1, bias=False)
        nn.init.zeros_(self.salida.weight)

    def percibir(self, x):
        return F.conv2d(x, self.filtros, padding=1, groups=self.canales)

    @staticmethod
    def vivas(x):
        return F.max_pool2d(x[:, 3:4], 3, 1, 1) > 0.1

    def forward(self, x, gen, azar=None):
        """x: (lote, canales, alto, ancho); gen: (lote, genes, alto, ancho); azar: máscara 0/1 de células que se actualizan."""
        antes = self.vivas(x)
        if azar is None:
            azar = torch.rand_like(x[:, :1]) < 0.5
        # Solo se calculan las células que se actualizan y tienen vida a dos pasos: el resultado es el mismo y cuesta la cuarta parte.
        i = (azar.bool() & (F.max_pool2d(x[:, 3:4], 5, 1, 2) > 0.1))[:, 0].flatten().nonzero()[:, 0]
        n, c, h, w = x.shape
        ve = self.percibir(x).permute(0, 2, 3, 1).reshape(n * h * w, -1)[i]
        g = gen.permute(0, 2, 3, 1).reshape(n * h * w, -1)[i]
        d = F.linear(torch.cat([ve, g], 1), self.entrada.weight[:, :, 0, 0], self.entrada.bias)
        d = F.linear(F.relu(d), self.salida.weight[:, :, 0, 0])
        x = x + torch.zeros(n * h * w, c).index_copy(0, i, d).view(n, h, w, c).permute(0, 3, 1, 2)
        return x * (antes & self.vivas(x)).to(x.dtype)


def semilla(n, lado, canales=CANALES):
    x = torch.zeros(n, canales, lado, lado)
    x[:, 3:, lado // 2, lado // 2] = 1
    return x


def mapa_genes(k, lado, genes=GENES):
    """k: (lote,) índice de especie -> (lote, genes, lado, lado)."""
    return F.one_hot(k, genes).float()[:, :, None, None].expand(-1, -1, lado, lado)
