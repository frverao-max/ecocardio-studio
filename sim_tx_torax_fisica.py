#!/usr/bin/env python3
"""
sim_tx_torax_fisica.py

Simulador fisico acustico 2D aislado (solo NumPy y Matplotlib) para validar el
modelo matematico del contacto de un transductor lineal (Tx) sobre la superficie
del torax con relieve y costillas subyacentes antes de llevarlo a WebGL/GLSL.

Unidades fisicas:
  - Posiciones y profundidades: centimetros (cm)
  - Frecuencia acustica: MHz
  - Velocidad del sonido: m/s
  - Impedancia acustica caracteristica (Z): MRayl

Sistema de coordenadas 2D:
  - x en [-4.0, +4.0] cm (horizontal a lo largo de la pared toracica)
  - z en [0.0, 8.0] cm (profundidad creciente hacia abajo, convencion ecografica)

Ejecucion:
  python3 sim_tx_torax_fisica.py
Genera:
  validacion_tx_torax.png
"""

import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Ellipse


# =============================================================================
# CONSTANTES ACUSTICAS DEL MODELO (TEXTO PLANO)
# =============================================================================
C_AIRE = 330.0          # m/s
Z_AIRE = 0.0004         # MRayl

C_GEL = 1480.0          # m/s (gel acustico acuoso)
Z_GEL = 1.48            # MRayl

C_TEJIDO = 1540.0       # m/s (tejido blando promedio)
Z_TEJIDO = 1.63         # MRayl

C_HUESO = 3200.0        # m/s (cortical costal)
Z_HUESO = 7.80          # MRayl

ATEN_BLANDO_DB_CM_MHZ = 0.5   # perdida = 0.5 * f_MHz * (2 * distancia_cm)
ATEN_HUESO_DB_CM_MHZ = 12.0   # perdida osea = 12.0 * f_MHz * (2 * distancia_osea_cm)
GAP_MAX_GEL_CM = 0.35         # maximo puenteo del gel acustico (3.5 mm)
R_AIRE_DROPOUT = 0.999        # reflexion casi total cuando hay aire (drop-out)

# Geometria 2D del dominio y de las 2 costillas elipticas
X_MIN_CM, X_MAX_CM = -4.0, 4.0
Z_MIN_CM, Z_MAX_CM = 0.0, 8.0

COSTILLAS = [
    {"xc": -1.6, "zc": 1.8, "a": 0.60, "b": 0.35},
    {"xc": +1.6, "zc": 1.8, "a": 0.60, "b": 0.35},
]


# =============================================================================
# 1. SUPERFICIE DE LA PIEL h(x) CON RELIEVE Y COMPRESION POR PRESION DEL Tx
# =============================================================================
def perfil_piel_reposo(x):
    """
    Calcula la profundidad en reposo h(x) de la superficie de la piel en cm.

    Formula en texto plano:
      h_base(x) = 0.72 + 0.032 * x^2
      prominencia_i(x) = -0.24 * exp(-((x - xc_i) / 0.65)^2)
      h_reposo(x) = h_base(x) + prominencia_1(x) + prominencia_2(x)

    Nota: como z crece hacia abajo, restar 0.24 cm sobre cada costilla crea
    dos prominencias anatomicas suaves que sobresalen hacia el transductor.
    """
    x_arr = np.asarray(x, dtype=np.float64)
    h_base = 0.72 + 0.032 * (x_arr ** 2)
    prom1 = -0.24 * np.exp(-((x_arr - COSTILLAS[0]["xc"]) / 0.65) ** 2)
    prom2 = -0.24 * np.exp(-((x_arr - COSTILLAS[1]["xc"]) / 0.65) ** 2)
    return h_base + prom1 + prom2


def perfil_piel_efectivo(x, x_tx, ancho_tx, presion_tx):
    """
    Calcula la superficie efectiva h_eff(x) considerando la presion mecanica del Tx.

    Formula en texto plano:
      w_tx(x) = exp(-((x - x_tx) / (0.55 * ancho_tx))^4)
      factor_aplanamiento = 1.0 - 0.60 * presion_tx * w_tx(x)
      indentacion_blanda(x) = 0.30 * presion_tx * w_tx(x) * (1.0 - 0.55 * rigidez_costal(x))
      h_eff(x) = h_base(x) + factor_aplanamiento * relieve_costillas(x) + indentacion_blanda(x)

    La variable presion_tx en [0, 1] aplana parcialmente las prominencias bajo la
    huella de la sonda y deprime mas el valle intercostal que la zona sobre costilla.
    """
    x_arr = np.asarray(x, dtype=np.float64)
    p = float(np.clip(presion_tx, 0.0, 1.0))

    h_base = 0.72 + 0.032 * (x_arr ** 2)
    g1 = np.exp(-((x_arr - COSTILLAS[0]["xc"]) / 0.65) ** 2)
    g2 = np.exp(-((x_arr - COSTILLAS[1]["xc"]) / 0.65) ** 2)
    relieve = -0.24 * (g1 + g2)

    # Ventana suave centrada bajo el ancho del transductor (super-gaussiana de orden 4)
    radio_huella = max(0.5, 0.55 * ancho_tx)
    w_tx = np.exp(-((x_arr - x_tx) / radio_huella) ** 4)

    # Rigidez local mayor sobre las costillas (menor compresibilidad sobre hueso)
    rigidez_costal = np.clip(g1 + g2, 0.0, 1.0)

    factor_aplanamiento = 1.0 - 0.60 * p * w_tx
    indentacion = 0.30 * p * w_tx * (1.0 - 0.55 * rigidez_costal)

    h_eff = h_base + factor_aplanamiento * relieve + indentacion

    # Tope de seguridad anatomico: la piel nunca penetra la cortical superior de la costilla
    # Cortical superior en z_sup = zc - b = 1.8 - 0.35 = 1.45 cm; margen minimo 0.20 cm
    return np.minimum(h_eff, 1.25)


def pendiente_y_normal_piel(x, x_tx, ancho_tx, presion_tx, eps=1e-4):
    """
    Calcula la derivada local dh_eff/dx por diferencia centrada y el vector normal
    unitario N que apunta hacia el interior del tejido (componente z positiva).

    Formula en texto plano:
      dh_dx = (h_eff(x + eps) - h_eff(x - eps)) / (2 * eps)
      tangente = (1, dh_dx)
      N_interior = (-dh_dx, +1) / sqrt(dh_dx^2 + 1)
    """
    dh_dx = (
        perfil_piel_efectivo(x + eps, x_tx, ancho_tx, presion_tx)
        - perfil_piel_efectivo(x - eps, x_tx, ancho_tx, presion_tx)
    ) / (2.0 * eps)
    norma = np.hypot(-dh_dx, 1.0)
    nx = -dh_dx / norma
    nz = 1.0 / norma
    return dh_dx, nx, nz


# =============================================================================
# 2. GEOMETRIA DE COSTILLAS (ELIPSES) Y LEY DE SNELL
# =============================================================================
def valor_elipse_costilla(x, z, costilla):
    """
    Evalua la funcion implicita normalizada de una elipse costal.

    Formula en texto plano:
      E(x, z) = ((x - xc) / a)^2 + ((z - zc) / b)^2
      E <= 1.0 indica interior de la costilla; E == 1.0 indica la cortical osea.
    """
    dx = (x - costilla["xc"]) / costilla["a"]
    dz = (z - costilla["zc"]) / costilla["b"]
    return dx * dx + dz * dz


def esta_en_costilla(x, z):
    """Devuelve mascara booleana True si (x, z) cae dentro de cualquiera de las 2 costillas."""
    e1 = valor_elipse_costilla(x, z, COSTILLAS[0])
    e2 = valor_elipse_costilla(x, z, COSTILLAS[1])
    return (e1 <= 1.0) | (e2 <= 1.0)


def aplicar_snell_2d(dir_inc, normal_in, c1, c2):
    """
    Aplica la Ley de Snell vectorial en 2D para pasar del medio 1 (velocidad c1)
    al medio 2 (velocidad c2) a traves de una interfaz con normal interior normal_in.

    Formulas en texto plano:
      sin(theta_t) / sin(theta_i) = c2 / c1
      cos_i = dot(dir_inc, normal_in)
      v_tangencial_i = dir_inc - cos_i * normal_in
      v_tangencial_t = (c2 / c1) * v_tangencial_i
      sin2_t = dot(v_tangencial_t, v_tangencial_t)
      si sin2_t < 1.0:
        dir_ref = v_tangencial_t + sqrt(1.0 - sin2_t) * normal_in
      si sin2_t >= 1.0:
        reflexion total interna (se devuelve transmision casi nula).
    """
    d = np.asarray(dir_inc, dtype=np.float64)
    d = d / (np.hypot(d[0], d[1]) + 1e-12)
    n = np.asarray(normal_in, dtype=np.float64)
    n = n / (np.hypot(n[0], n[1]) + 1e-12)

    cos_i = float(d[0] * n[0] + d[1] * n[1])
    if cos_i < 0.0:
        n = -n
        cos_i = -cos_i

    ratio = c2 / c1
    vt_x = (d[0] - cos_i * n[0]) * ratio
    vt_z = (d[1] - cos_i * n[1]) * ratio
    sin2_t = vt_x * vt_x + vt_z * vt_z

    if sin2_t >= 0.999:
        # Reflexion total interna: el rayo se desvía rasante con transmision despreciable
        t_norm = np.hypot(vt_x, vt_z) + 1e-12
        return np.array([vt_x / t_norm, vt_z / t_norm]), 0.02

    cos_t = np.sqrt(1.0 - sin2_t)
    rx = vt_x + cos_t * n[0]
    rz = vt_z + cos_t * n[1]
    rnorm = np.hypot(rx, rz) + 1e-12
    return np.array([rx / rnorm, rz / rnorm]), 1.0


# =============================================================================
# 3. SIMULACION FISICA DE LOS 128 RAYOS Y RECONSTRUCCION MODO B
# =============================================================================
def simular_tx_torax(
    x_tx=0.10,
    z_tx=0.60,
    theta=5.2,
    frecuencia_mhz=7.5,
    usar_gel=True,
    presion_tx=0.35,
    ancho_tx=3.8,
    n_elementos=128,
    usar_tgc=True,
    tgc_comp_frac=0.70,
    nx_img=360,
    nz_img=360,
    semilla=42,
):
    """
    Ejecuta la simulacion completa de propagacion acustica por rayos desde los
    128 elementos de un transductor lineal sobre el torax con relieve.

    Parametros:
      x_tx, z_tx     : centro de la cara activa del Tx en cm
      theta          : angulo de inclinacion del Tx en grados (+ eleva borde derecho)
      frecuencia_mhz : frecuencia central del transductor en MHz (ej. 7.5)
      usar_gel       : True si hay gel acustico (Z=1.48 MRayl, gap <= 0.35 cm)
      presion_tx     : compresion normalizada [0, 1] aplicada sobre la piel
      ancho_tx       : apertura lineal del Tx en cm (3.8 cm)
      n_elementos    : numero de elementos emisores (128)
      usar_tgc       : activa compensacion simple de ganancia en profundidad (TGC)
      tgc_comp_frac  : fraccion de atenuacion en tejido blando compensada por TGC
    """
    rng = np.random.default_rng(semilla)

    # Orientacion de la cara del transductor:
    # tangente = (cos(theta_rad), -sin(theta_rad))
    # normal hacia tejido = (sin(theta_rad), cos(theta_rad))
    theta_rad = np.deg2rad(theta)
    tx_tang = np.array([np.cos(theta_rad), -np.sin(theta_rad)], dtype=np.float64)
    tx_dir = np.array([np.sin(theta_rad), np.cos(theta_rad)], dtype=np.float64)

    # Posiciones (x_e, z_e) de los 128 elementos a lo largo de la cara del Tx
    s_elem = np.linspace(-0.5 * ancho_tx, 0.5 * ancho_tx, n_elementos)
    x_elems = x_tx + s_elem * tx_tang[0]
    z_elems = z_tx + s_elem * tx_tang[1]

    # Superficie efectiva de piel en cada x_e y calculo del gap = h_eff(x_e) - z_e
    h_en_elems = perfil_piel_efectivo(x_elems, x_tx, ancho_tx, presion_tx)
    gaps = h_en_elems - z_elems

    # Coeficiente de reflexion en interfaz tejido blando -> hueso costal
    # Formula: R_hueso = ((Z_hueso - Z_tejido) / (Z_hueso + Z_tejido))^2
    r_hueso = ((Z_HUESO - Z_TEJIDO) / (Z_HUESO + Z_TEJIDO)) ** 2
    t_hueso = 1.0 - r_hueso

    # Coeficiente de reflexion en interfaz gel -> piel/tejido blando
    # Formula: R_gel_piel = ((Z_tejido - Z_gel) / (Z_tejido + Z_gel))^2
    r_gel_piel = ((Z_TEJIDO - Z_GEL) / (Z_TEJIDO + Z_GEL)) ** 2

    # Grillas espaciales para reconstruccion Modo B en coordenadas fisicas (x, z)
    x_grid = np.linspace(X_MIN_CM, X_MAX_CM, nx_img)
    z_grid = np.linspace(Z_MIN_CM, Z_MAX_CM, nz_img)
    X_g, Z_g = np.meshgrid(x_grid, z_grid)

    # Mapa sintetico de reflectividad de fondo (capas fasciales, musculo intercostal,
    # linea pleural/pericardica profunda y micro-dispersores tisulares)
    h_mapa = perfil_piel_efectivo(X_g, x_tx, ancho_tx, presion_tx)
    prof_bajo_piel = Z_g - h_mapa

    reflectividad_fondo = np.zeros_like(X_g)
    en_tejido = prof_bajo_piel >= 0.0
    # Tejido subcutaneo y musculo intercostal con estriacion fascial sutil
    reflectividad_fondo[en_tejido] = (
        0.16
        + 0.05 * np.sin(prof_bajo_piel[en_tejido] * 7.5 + 0.6 * X_g[en_tejido]) ** 2
    )
    # Capa fascial superficial (~0.45 cm bajo la piel)
    reflectividad_fondo += 0.24 * np.exp(-((prof_bajo_piel - 0.45) / 0.09) ** 2) * en_tejido
    # Interfaz pleuro-pericardica / pared profunda (~2.85 cm y ~5.35 cm)
    reflectividad_fondo += 0.45 * np.exp(-((Z_g - (2.85 + 0.03 * X_g ** 2)) / 0.11) ** 2) * en_tejido
    reflectividad_fondo += 0.28 * np.exp(-((Z_g - (5.35 + 0.02 * X_g ** 2)) / 0.14) ** 2) * en_tejido

    # Imagen acumuladora de intensidad Modo B y contador de pesos por pixel
    bmode_sum = np.zeros((nz_img, nx_img), dtype=np.float64)
    bmode_w = np.zeros((nz_img, nx_img), dtype=np.float64)

    # Muestreo fino a lo largo de cada rayo (ds < dz_px para evitar huecos por muestreo)
    n_pasos = 460
    s_max_cm = 8.8
    ds = s_max_cm / n_pasos

    rayos_traza = []
    estados_acople = []  # "contacto" | "gel" | "aire"

    dx_px = (X_MAX_CM - X_MIN_CM) / (nx_img - 1)
    dz_px = (Z_MAX_CM - Z_MIN_CM) / (nz_img - 1)
    kernel_lat = ((-2, 0.08), (-1, 0.22), (0, 0.40), (1, 0.22), (2, 0.08))

    for i in range(n_elementos):
        xe = float(x_elems[i])
        ze = float(z_elems[i])
        gap = float(gaps[i])

        # ---------------------------------------------------------------------
        # A) Acoplamiento en la cara del Tx: Aire vs Gel vs Contacto directo
        # ---------------------------------------------------------------------
        if gap > 0.0 and ((not usar_gel) or (gap > GAP_MAX_GEL_CM)):
            # Drop-out por aire: R = 0.999 -> practicamente toda la energia rebota
            estado = "aire"
            r_acople = R_AIRE_DROPOUT
            t_acople = 1.0 - r_acople
            c_inc = C_AIRE
        elif gap > 0.0 and usar_gel and (gap <= GAP_MAX_GEL_CM):
            # Acoplamiento mediante pelicula de gel (Z_gel = 1.48 MRayl)
            estado = "gel"
            r_acople = r_gel_piel
            t_acople = 1.0 - r_acople
            c_inc = C_GEL
        else:
            # Contacto directo lente-piel (gap <= 0)
            estado = "contacto"
            r_acople = 0.004
            t_acople = 1.0 - r_acople
            c_inc = C_GEL

        estados_acople.append(estado)

        # Punto de entrada aproximado del rayo sobre la superficie de la piel
        dist_a_piel = max(0.0, gap) / max(0.35, float(tx_dir[1]))
        x_in = xe + tx_dir[0] * dist_a_piel
        z_in = float(perfil_piel_efectivo(x_in, x_tx, ancho_tx, presion_tx))

        # ---------------------------------------------------------------------
        # B) Normal local de la piel y Ley de Snell hacia tejido blando
        # ---------------------------------------------------------------------
        _, nx_p, nz_p = pendiente_y_normal_piel(x_in, x_tx, ancho_tx, presion_tx)
        normal_in = np.array([nx_p, nz_p], dtype=np.float64)

        if estado == "aire":
            # El aire bloquea el paso; mantenemos direccion nominal con transmision ~0.001
            dir_ref = tx_dir.copy()
            t_snell = 1.0
        else:
            dir_ref, t_snell = aplicar_snell_2d(tx_dir, normal_in, c_inc, C_TEJIDO)

        # Energia transmitida inicial (ida y vuelta al cruzar la interfaz de entrada: T^2)
        trans_entrada_iv = (t_acople * t_snell) ** 2

        # ---------------------------------------------------------------------
        # C) Marcha a lo largo del rayo refractado con atenuacion y costillas
        # ---------------------------------------------------------------------
        px_ray = x_in + dir_ref[0] * np.arange(n_pasos) * ds
        pz_ray = z_in + dir_ref[1] * np.arange(n_pasos) * ds

        en_hueso_prev = False
        dist_blando_cm = 0.0
        dist_hueso_cm = 0.0
        trans_osea_acum = 1.0

        xs_vis = [xe, x_in]
        zs_vis = [ze, z_in]

        for k in range(n_pasos):
            rx = float(px_ray[k])
            rz = float(pz_ray[k])
            if rx < X_MIN_CM or rx > X_MAX_CM or rz < Z_MIN_CM or rz > Z_MAX_CM:
                break

            en_hueso = bool(esta_en_costilla(rx, rz))
            eco_interfaz = 0.0

            # Deteccion de entrada/salida de la cortical costal
            if en_hueso and not en_hueso_prev:
                # Eco cortical hiperecoico intenso proporcional a R_hueso
                eco_interfaz = 3.20 * r_hueso
                # Caida abrupta de transmision al entrar al hueso (ida y vuelta: T_hueso^2)
                trans_osea_acum *= (t_hueso ** 2)
            elif (not en_hueso) and en_hueso_prev:
                # Salida cortical posterior (muy atenuada tras atravesar el hueso)
                trans_osea_acum *= (t_hueso ** 2)
                eco_interfaz = 0.65 * r_hueso

            if en_hueso:
                dist_hueso_cm += ds
            else:
                dist_blando_cm += ds
            en_hueso_prev = en_hueso

            # Eco fuerte en la dermis de entrada (si no hay drop-out por aire)
            if k < 4 and estado != "aire":
                eco_interfaz += 0.52 * (1.0 - k / 4.0)

            # Perdida por atenuacion ida y vuelta en dB:
            #   perdida_blando_dB = 0.5 * f_MHz * (2 * dist_blando_cm)
            #   perdida_hueso_dB  = 12.0 * f_MHz * (2 * dist_hueso_cm)
            # Compensacion TGC simple sobre la profundidad total en tejido blando:
            #   tgc_dB = tgc_comp_frac * (0.5 * f_MHz * (2 * (dist_blando_cm + dist_hueso_cm)))
            perdida_blando_db = ATEN_BLANDO_DB_CM_MHZ * frecuencia_mhz * (2.0 * dist_blando_cm)
            perdida_hueso_db = ATEN_HUESO_DB_CM_MHZ * frecuencia_mhz * (2.0 * dist_hueso_cm)
            if usar_tgc:
                prof_total = dist_blando_cm + dist_hueso_cm
                tgc_db = tgc_comp_frac * ATEN_BLANDO_DB_CM_MHZ * frecuencia_mhz * (2.0 * prof_total)
            else:
                tgc_db = 0.0

            perdida_neta_db = max(0.0, perdida_blando_db + perdida_hueso_db - tgc_db)
            # Factor de intensidad acustica = 10^(-perdida_neta_dB / 10)
            factor_aten = 10.0 ** (-perdida_neta_db / 10.0)

            # Indice de pixel en la grilla Modo B
            ix = int(round((rx - X_MIN_CM) / dx_px))
            iz = int(round((rz - Z_MIN_CM) / dz_px))
            if 0 <= ix < nx_img and 0 <= iz < nz_img:
                # Reflectividad local (baja dentro de la medula osea sombreada)
                refl_local = 0.03 if en_hueso else float(reflectividad_fondo[iz, ix])

                # El eco de cortical anterior se evalua ANTES de la caida de transmision osea
                if eco_interfaz > 0.0 and en_hueso and dist_hueso_cm <= ds * 1.5:
                    intensidad_eco = (
                        trans_entrada_iv * (10.0 ** (-max(0.0, perdida_blando_db - tgc_db) / 10.0)) * eco_interfaz
                    )
                else:
                    intensidad_eco = (
                        trans_entrada_iv * trans_osea_acum * factor_aten * (refl_local + eco_interfaz)
                    )

                # Deposito con PSF lateral gaussiana (5 pixeles) para reconstruccion continua
                for ox, wx in kernel_lat:
                    j = ix + ox
                    if 0 <= j < nx_img:
                        bmode_sum[iz, j] += intensidad_eco * wx
                        bmode_w[iz, j] += wx

            if (i % 6 == 0) and (k % 8 == 0):
                xs_vis.append(rx)
                zs_vis.append(rz)

        if i % 6 == 0:
            rayos_traza.append((np.array(xs_vis), np.array(zs_vis), estado))

    # Normalizar intensidad media en cada pixel iluminado por los rayos
    intensidad_bmode = np.zeros_like(bmode_sum)
    mask_ilum = bmode_w > 1e-6
    intensidad_bmode[mask_ilum] = bmode_sum[mask_ilum] / bmode_w[mask_ilum]

    # -------------------------------------------------------------------------
    # D) Speckle multiplicativo basico (estadistica Rayleigh correlacionada)
    # -------------------------------------------------------------------------
    ruido_re = rng.standard_normal((nz_img, nx_img))
    ruido_im = rng.standard_normal((nz_img, nx_img))

    def suavizar_3x3(arr):
        tmp = 0.25 * np.roll(arr, -1, axis=1) + 0.50 * arr + 0.25 * np.roll(arr, 1, axis=1)
        return 0.25 * np.roll(tmp, -1, axis=0) + 0.50 * tmp + 0.25 * np.roll(tmp, 1, axis=0)

    r_re = suavizar_3x3(ruido_re)
    r_im = suavizar_3x3(ruido_im)
    speckle_mult = np.hypot(r_re, r_im)
    speckle_mult = speckle_mult / (np.mean(speckle_mult) + 1e-12)

    # Modulacion multiplicativa del speckle + compresion logaritmica (rango dinamico ~42 dB)
    intensidad_con_speckle = intensidad_bmode * (0.35 + 0.65 * speckle_mult)
    piso_ruido = 1.8e-4
    db_img = 10.0 * np.log10(np.maximum(intensidad_con_speckle, piso_ruido) / piso_ruido)
    bmode_gris = np.clip(db_img / 42.0, 0.0, 1.0)

    return {
        "x_grid": x_grid,
        "z_grid": z_grid,
        "x_elems": x_elems,
        "z_elems": z_elems,
        "h_en_elems": h_en_elems,
        "gaps": gaps,
        "estados_acople": estados_acople,
        "rayos_traza": rayos_traza,
        "bmode_gris": bmode_gris,
        "params": {
            "x_tx": x_tx,
            "z_tx": z_tx,
            "theta": theta,
            "frecuencia_mhz": frecuencia_mhz,
            "usar_gel": usar_gel,
            "presion_tx": presion_tx,
            "ancho_tx": ancho_tx,
            "n_elementos": n_elementos,
            "usar_tgc": usar_tgc,
        },
    }


# =============================================================================
# 4. VISUALIZACION DE VALIDACION (2 PANELES) Y GUARDADO PNG
# =============================================================================
def graficar_validacion(res, ruta_salida="validacion_tx_torax.png"):
    p = res["params"]
    x_line = np.linspace(X_MIN_CM, X_MAX_CM, 500)
    h_rep = perfil_piel_reposo(x_line)
    h_eff = perfil_piel_efectivo(x_line, p["x_tx"], p["ancho_tx"], p["presion_tx"])

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(13.5, 6.2), dpi=150)
    fig.patch.set_facecolor("#0f172a")

    # -------------------------------------------------------------------------
    # PANEL IZQUIERDO: Esquema fisico (Tx, piel con relieve, aire/gel, costillas, rayos)
    # -------------------------------------------------------------------------
    ax1.set_facecolor("#111827")
    ax1.fill_between(x_line, h_eff, Z_MAX_CM, color="#1e293b", alpha=0.85, label="Tejido blando (c=1540 m/s, Z=1.63)")

    ax1.plot(x_line, h_rep, "--", color="#94a3b8", lw=1.2, alpha=0.8, label="Piel en reposo h(x)")
    ax1.plot(x_line, h_eff, "-", color="#f59e0b", lw=2.2, label=f"Piel efectiva h_eff(x) (presion={p['presion_tx']:.2f})")

    xe = res["x_elems"]
    ze = res["z_elems"]
    he = res["h_en_elems"]
    estados = np.array(res["estados_acople"])

    mask_gel = estados == "gel"
    mask_aire = estados == "aire"
    if np.any(mask_gel):
        ax1.fill_between(
            xe, ze, he, where=mask_gel, interpolate=True,
            color="#38bdf8", alpha=0.55, label="Gel acustico (Z=1.48, gap<=0.35 cm)"
        )
    if np.any(mask_aire):
        ax1.fill_between(
            xe, ze, he, where=mask_aire, interpolate=True,
            color="#ef4444", alpha=0.60, label="Aire / Drop-out (R=0.999)"
        )

    for idx_c, c in enumerate(COSTILLAS):
        elip = Ellipse(
            (c["xc"], c["zc"]),
            width=2.0 * c["a"],
            height=2.0 * c["b"],
            facecolor="#e2e8f0",
            edgecolor="#ffffff",
            linewidth=1.8,
            zorder=5,
            label="Costillas (Z=7.80 MRayl)" if idx_c == 0 else None,
        )
        ax1.add_patch(elip)

    colores_rayo = {"contacto": "#22c55e", "gel": "#38bdf8", "aire": "#f87171"}
    etiquetas_usadas = set()
    for xs_r, zs_r, est in res["rayos_traza"]:
        lbl = None
        if est not in etiquetas_usadas:
            etiquetas_usadas.add(est)
            lbl = (
                "Rayos refractados (contacto)" if est == "contacto"
                else "Rayos refractados (gel)" if est == "gel"
                else "Rayos bloqueados (aire)"
            )
        ax1.plot(
            xs_r, zs_r,
            color=colores_rayo[est],
            lw=0.95 if est != "aire" else 0.75,
            alpha=0.72 if est != "aire" else 0.45,
            ls="-" if est != "aire" else ":",
            zorder=4,
            label=lbl,
        )

    ax1.plot(xe, ze, color="#facc15", lw=4.5, solid_capstyle="butt", zorder=7, label=f"Transductor lineal ({p['ancho_tx']} cm, {p['n_elementos']} elem.)")

    ax1.set_xlim(X_MIN_CM, X_MAX_CM)
    ax1.set_ylim(Z_MAX_CM, Z_MIN_CM)
    ax1.set_xlabel("Posicion lateral x (cm)", color="#e2e8f0", fontsize=10)
    ax1.set_ylabel("Profundidad z (cm)", color="#e2e8f0", fontsize=10)
    ax1.set_title(
        f"Esquema Fisico: Tx (x={p['x_tx']:.2f}, z={p['z_tx']:.2f} cm, theta={p['theta']:.1f} deg, {p['frecuencia_mhz']} MHz)",
        color="#f8fafc", fontsize=10.5, fontweight="bold", pad=10,
    )
    ax1.tick_params(colors="#cbd5e1")
    ax1.grid(color="#334155", alpha=0.35, ls=":")
    ax1.legend(loc="lower left", fontsize=7.5, facecolor="#0f172a", edgecolor="#475569", labelcolor="#f1f5f9", framealpha=0.92)

    # -------------------------------------------------------------------------
    # PANEL DERECHO: Imagen sintetica Modo B en escala de grises + speckle
    # -------------------------------------------------------------------------
    ax2.set_facecolor("#000000")
    ax2.imshow(
        res["bmode_gris"],
        cmap="gray",
        vmin=0.0,
        vmax=1.0,
        extent=[X_MIN_CM, X_MAX_CM, Z_MAX_CM, Z_MIN_CM],
        aspect="auto",
        interpolation="bilinear",
    )
    ax2.plot([xe[0], xe[-1]], [ze[0], ze[-1]], color="#facc15", lw=2.2, alpha=0.85)
    ax2.set_xlim(X_MIN_CM, X_MAX_CM)
    ax2.set_ylim(Z_MAX_CM, Z_MIN_CM)
    ax2.set_xlabel("Posicion lateral x (cm)", color="#e2e8f0", fontsize=10)
    ax2.set_ylabel("Profundidad z (cm)", color="#e2e8f0", fontsize=10)
    ax2.set_title(
        f"Modo B Sintetico (Gel={'SI' if p['usar_gel'] else 'NO'}, TGC={'ON' if p['usar_tgc'] else 'OFF'}, Speckle Multiplicativo)",
        color="#f8fafc", fontsize=10.5, fontweight="bold", pad=10,
    )
    ax2.tick_params(colors="#cbd5e1")

    ax2.text(-1.45, 1.32, "Cortical costal", color="#fde047", fontsize=8, ha="center", fontweight="bold")
    ax2.text(1.45, 1.32, "Cortical costal", color="#fde047", fontsize=8, ha="center", fontweight="bold")
    ax2.text(-1.25, 4.6, "Sombra\nacustica", color="#94a3b8", fontsize=8, ha="center")
    ax2.text(0.35, 4.4, "Ventana\nintercostal", color="#38bdf8", fontsize=8, ha="center", fontweight="bold")
    if np.any(mask_aire):
        x_air_mid = float(np.mean(xe[mask_aire]))
        ax2.text(x_air_mid + 0.55, 3.0, "Drop-out\naire", color="#f87171", fontsize=8, ha="center", fontweight="bold")

    fig.tight_layout(pad=1.6)
    fig.savefig(ruta_salida, dpi=150, facecolor=fig.get_facecolor())
    plt.close(fig)


if __name__ == "__main__":
    resultado = simular_tx_torax(
        x_tx=0.18,
        z_tx=0.52,
        theta=6.0,
        frecuencia_mhz=7.5,
        usar_gel=True,
        presion_tx=0.35,
    )
    graficar_validacion(resultado, "validacion_tx_torax.png")

    estados = np.array(resultado["estados_acople"])
    print("Validacion completada -> validacion_tx_torax.png")
    print(
        f"Elementos (128 total): contacto={np.sum(estados == 'contacto')}, "
        f"gel={np.sum(estados == 'gel')}, aire_dropout={np.sum(estados == 'aire')}"
    )
    print(
        f"Gap min/max bajo Tx: {np.min(resultado['gaps']):.3f} cm / {np.max(resultado['gaps']):.3f} cm"
    )
